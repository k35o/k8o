import { MESSAGE } from '../messages.ts';

// 実行ページで動かす js の1行目の頭に足す。js が最初の処理を終えたところで ready を送り、固まった js からは送らない。
// 例の js が最上位に parent という名前を作ると、そちらが見えるので、globalThis から取る
export const READY_SCRIPT = `globalThis.queueMicrotask(() => globalThis.parent.postMessage({ type: '${MESSAGE.ready}' }, '*'));`;

// 実行ページで動かす例にだけ入れる。Firefox と Safari は、sandbox の iframe が履歴を動かすと、埋め込む側のページごと戻す。
// 例の js が parent に代入すると、エラーにならないまま、返事も高さも届かなくなる。書き込めなくして、その行のエラーにする。
// Safari は、エラーの文に、失敗した呼び出しのコードを入れる。見張り（time-limit.ts）が差し込んだ字が混ざると、橋渡しが送る
// 500字を使い切って理由が消えるので、文にするときに印の間を除く。Chromium は、長い関数のコードの途中を省いて入れる。
// await の値を包んだ関数の名前が出る所は、包まないときに Chromium が使う言い方に戻す。
// 見張りが終わらない js を抜けるのに投げたエラーは、橋渡しに渡さない。止めた理由は、見張りが別に知らせる。Chromium は
// window のイベントを capture でも足した順に渡すので、このスクリプトは橋渡しより前に置く
export const RUNNER_DEMO_SCRIPT = String.raw`Object.defineProperty(globalThis, 'parent', { value: parent, writable: false });
for (const type of ['error', 'unhandledrejection']) {
  addEventListener(type, (event) => {
    if ((event.error ?? event.reason)?.__k8oStop === true) event.stopImmediatePropagation();
  });
}
for (const name of ['back', 'forward', 'go']) {
  History.prototype[name] = () => parent.postMessage({ type: '${MESSAGE.blocked}', by: 'call', what: 'history.' + name }, '*');
}
{
  const { toString } = Error.prototype;
  Error.prototype.toString = function () {
    return toString.call(this)
      .replaceAll(/awaitの値(?:\(\.{3}\)| is not a function or its return value)+/gu, '(intermediate value)')
      .replaceAll(/awaitの値\(|\/\*<\*\/.*?(?:\/\*>\*\/\)?|(?=\.{3}<omitted>))|\/\*>\*\/\)?\}/gu, '');
  };
}`;
