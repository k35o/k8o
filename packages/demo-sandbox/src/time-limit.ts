import { getLineInfo, Parser } from 'acorn';
import type { Node, SourceLocation } from 'acorn';

import { MESSAGE } from './messages.ts';

// await には、本体が無い
type Watched = Node & { body?: Node; loc: SourceLocation };

// isAsync は、async の関数の中か。最上位も await を書けるが、自分を待つ再帰にはならないので、投げて終わらせる側に入れる
type Found = { node: Watched; isAsync: boolean };

type Insertion = [at: number, text: string];

// acorn が正規表現を確かめる関数に渡す値。acorn の型には無い
type RegExpLiteral = { start: number; source: string; flags: string };

// 待っていた await の続きは、関数の頭を通らずに動き出す。見張らないと、止めたあとも、溜まった続きが何百万件も動いてエラーを
// 投げ、Chromium では何分も固まる
const WATCHED_TYPES = new Set([
  'ForStatement',
  'ForInStatement',
  'ForOfStatement',
  'WhileStatement',
  'DoWhileStatement',
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression',
  'AwaitExpression',
]);

// 1行にして例の1行目と同じ行に置き、エラーの行の番号をずらさない。例の js が最上位に同じ名前（performance など）を作ると、
// そちらが見えるので、globalThis から取る。例の js が差し替えた組み込みにも見張りが入っていて、呼ぶと自分を呼び続けるので、
// performance.now は差し替えられる前に控え、配列の fill は使わない。
// 毎回時計を見ると、軽いループが何十倍も遅くなるので、前に見てから1ミリ秒たっていなければ、見ない回を1つずつ、31回まで増やす。
// 初めから31回にすると、1周ごとに倍の重さになるループが、見ないあいだに何秒もかかるようになる。まとめて数えると、軽いループの
// あとの重いループを31周も見逃すので、差し込んだ所ごとに数える。
// 時計は、今の処理と、そこから続く microtask が終わったら戻す。setTimeout や scheduler.yield() の合図で戻すと、ほかの処理が
// 先に続けて動いたときに、合わせて1秒を超えた正しい js を止める。終わったかは、microtask が1000回まわるあいだ呼ばれないことで
// 見る。すぐに戻すと、while (true) await 0 を止められない。1000回あれば、32回に1回しか呼ばれなくても、async の関数を30段
// たどって待つループまで見張れる。
// 止めた理由は、エラーを投げるだけでは、例の js が受けて届かないことがあるので、別に知らせる。止めた所はスタックがあふれる
// 手前のことがあるので、処理を抜けてから送る（settle の次の回は、ループの中で溜めた処理より先に来る）。
// 要素を足し続けるループは、1秒で何百万個も足す。止めても、描くのに何十秒も固まるので、1万個を超えていたら文書ごと隠す。
// 外さないのは、入れ子の深い文書だと、Safari と Firefox では、外すのに何分もかかるため。
// 投げるのは、呼んだ側を終わらせるため。溜めた then や setTimeout の処理は1秒で1,000万件になることがあり、どれも投げると何秒も
// 固まるので、関数は1000回までにし、そのあとは動かさずに返す。ループは返して抜けられないので、いつも投げる。
// async の関数の中では、ループも、投げずに待ち続ける。自分を待つ再帰は1秒で何百万段も積まれ、Safari では、投げたエラーが
// 1段ずつ戻るのに何秒もかかる
const runtimeFor = (count: number): string =>
  `const __k8oRest = [${'0,'.repeat(count)}], awaitの値 = (value) => value; let __k8oCheck;
{
  const { Error, document, parent, performance } = globalThis;
  const clock = performance.now.bind(performance);
  const last = [...__k8oRest], skips = [...__k8oRest];
  const message = '1秒たっても終わらないので、JS を止めました。もう一度実行するまで動きません。';
  class Stop extends Error { __k8oStop = true }
  let deadline = 0, turns = 0, line = 0, throws = 1000;
  const tell = () => {
    parent.postMessage({ type: '${MESSAGE.error}', message, line }, '*');
    const nodes = document.createTreeWalker(document);
    let count = 0;
    while (count <= 10000 && nodes.nextNode()) count += 1;
    if (count > 10000) document.documentElement.style.display = 'none';
  };
  const settle = async () => {
    for (; turns < 1000; turns += 1) {
      await 0;
      if (line) return tell();
    }
    deadline = 0;
  };
  __k8oCheck = (at, start, late, canWait) => {
    if (!line) {
      const now = clock();
      turns = 0;
      if (!deadline) { settle(); deadline = now + 1000; }
      if (now <= deadline + late) {
        if (now - last[at] > 1) skips[at] = 0;
        else if (skips[at] < 31) skips[at] += 1;
        __k8oRest[at] = skips[at];
        last[at] = now;
        return;
      }
      for (let i = 0; i < last.length; i += 1) __k8oRest[i] = 0;
      line = start;
    }
    if (canWait || (late && (throws -= 1) < 0)) return true;
    throw new Stop(message);
  };
}`.replaceAll(/\n\s*/gu, ' ');

// 回数は、差し込んだ所で数える。無限の再帰は、見張りの中であふれることがある。そのまま投げると、エラーの行が見張りを置いた
// 1行目になるので、差し込んだ所で作り直す。
// 関数と await は、ループより0.1秒遅く止める。同じにすると、終わらないループが関数を呼んでいるときに、直す所ではない関数の行を
// 知らせる
const callFor = ({ node, isAsync }: Found, at: number): string => {
  const isLoop = node.type.includes('Statement');
  const canWait = isAsync || !node.body;
  const isDue = `--__k8oRest[${at}]<0`;
  const check = `__k8oCheck(${at},${node.loc.start.line},${isLoop ? 0 : 100},${canWait})`;
  const giveUp = canWait ? 'await new globalThis.Promise(()=>{})' : 'return';
  return node.body
    ? `if(${isDue})try{${isLoop && !canWait ? check : `if(${check})${giveUp}`}}catch(e){throw new e.constructor(e.message)}`
    : `${isDue}&&${check}&&${giveUp}`;
};

const isNode = (value: unknown): value is Node =>
  typeof value === 'object' &&
  value !== null &&
  'type' in value &&
  typeof value.type === 'string';

const isWatched = (node: Node): node is Watched =>
  WATCHED_TYPES.has(node.type) &&
  (!('body' in node) || isNode(node.body)) &&
  Boolean(node.loc);

// 内側を先に並べる。static ブロックには、async の関数の中でも await を書けない
const findWatched = (node: Node, isInAsync: boolean): Found[] => {
  const isAsync =
    'async' in node
      ? node.async === true
      : isInAsync && node.type !== 'StaticBlock';
  const inner = Object.values(node)
    .flat()
    .filter(isNode)
    .flatMap((child) => findWatched(child, isAsync));
  return isWatched(node) ? [...inner, { node, isAsync }] : inner;
};

// 差し込む字は /*<*/ と /*>*/ で挟み、この印で、エラーの文から除く（bridge.ts）。Safari が文に入れるコードは、閉じるかっこの
// 手前で切れることがあるので、かっこは /*>*/ のすぐ後ろに置く。
// await は、値をそのまま返す関数で包む。かっこで始めると、セミコロンの無い前の行とつながる。値の使い方を間違えると、エラーの文に
// 関数の名前が出る。bridge.ts で元の言い方に戻すが、読者が error.message を自分で画面に出すこともあるので、読める名前にする
const insertionsFor = (
  found: Found,
  at: number,
): [open: Insertion, close: Insertion] => {
  const call = callFor(found, at);
  const { type, start, end, body } = found.node;
  if (!body) {
    return [
      [start, 'awaitの値('],
      [end, `/*<*/,${call}/*>*/)`],
    ];
  }
  if (body.type === 'BlockStatement') {
    return [
      [body.start + 1, `/*<*/${call}/*>*/`],
      [body.end, ''],
    ];
  }
  const isArrow = type === 'ArrowFunctionExpression';
  return [
    [body.start, `/*<*/{${call}${isArrow ? 'return(' : ''}/*>*/`],
    [body.end, `/*>*/${isArrow ? ')' : ''}}`],
  ];
};

// 正規表現の中身は、acorn の代わりにブラウザに確かめさせる。acorn は、深いかっこの中に同じ名前の組を並べた2万字に10秒を
// 超え、見張りを入れる前に、埋め込む側のページが止まる
const JsParser = Parser.extend(
  (Base) =>
    class extends Base {
      validateRegExpPattern({ start, source, flags }: RegExpLiteral): void {
        try {
          // oxlint-disable-next-line no-new -- 組み立てられるかだけを見る
          new RegExp(source, flags);
        } catch (error) {
          const { line, column } = getLineInfo(this.input, start);
          const message = error instanceof Error ? error.message : '';
          throw new SyntaxError(`${message} (${line}:${column})`, {
            cause: error,
          });
        }
      }
    },
);

// ループと関数の先頭と、await のすぐ後ろに、1つの処理が1秒を超えたら止める呼び出しを差し込む。読めない構文は、見張れないまま
// 動かさずに投げる
export const addTimeLimit = (code: string): string => {
  // () => ({ a: 1 }) のかっこも、本体に含める
  const tree = JsParser.parse(code, {
    ecmaVersion: 'latest',
    locations: true,
    preserveParens: true,
    sourceType: 'module',
  });
  const insertions = findWatched(tree, false).map(insertionsFor);
  let from = 0;
  // 同じ所に並ぶ字（async () => await a の a の前後）は、内側から閉じ、外側から開く
  const limited = [
    ...insertions.map(([, close]) => close),
    ...insertions.map(([open]) => open).toReversed(),
  ]
    .toSorted(([a], [b]) => a - b)
    .map(([at, text]) => {
      const before = code.slice(from, at);
      from = at;
      return before + text;
    });
  return runtimeFor(insertions.length) + limited.join('') + code.slice(from);
};
