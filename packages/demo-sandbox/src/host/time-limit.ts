import { getLineInfo, Parser } from 'acorn';
import type { Node, SourceLocation } from 'acorn';

import { runtimeFor } from '../in-demo/watchdog.ts';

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

// 差し込む字は /*<*/ と /*>*/ で挟み、この印で、エラーの文から除く（runner-bridge.ts）。Safari が文に入れるコードは、閉じるかっこの
// 手前で切れることがあるので、かっこは /*>*/ のすぐ後ろに置く。
// await は、値をそのまま返す関数で包む。かっこで始めると、セミコロンの無い前の行とつながる。値の使い方を間違えると、エラーの文に
// 関数の名前が出る。runner-bridge.ts で元の言い方に戻すが、読者が error.message を自分で画面に出すこともあるので、読める名前にする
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
