import { MESSAGE } from '../messages.ts';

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
export const runtimeFor = (count: number): string =>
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
