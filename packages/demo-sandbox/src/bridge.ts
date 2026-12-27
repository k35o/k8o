import { MESSAGE } from './messages.ts';

// 埋め込む側から配色を受け取り、文書の高さを知らせる。iframe は sandbox で origin を持たず、埋め込む側の
// localStorage も class も読めない。
// 埋め込む側の CSP はこの字のハッシュを許す。中のコメントも含めて1文字でも変えると、公開し直したときに
// 開いたままの古いタブで配色と高さが止まる
export const BRIDGE_SCRIPT = `const host = window.parent;

const reportHeight = () => {
  const height = Math.ceil(document.documentElement.getBoundingClientRect().height);
  host.postMessage({ type: '${MESSAGE.height}', height }, '*');
};

addEventListener('message', (event) => {
  if (event.source !== host || event.data?.type !== '${MESSAGE.colorScheme}') return;
  const { colorScheme } = event.data;
  if (colorScheme === 'light' || colorScheme === 'dark') {
    document.documentElement.style.colorScheme = colorScheme;
  }
  // 記事の hydrate より先に読み終えると、ready と最初の高さは記事に届かない。記事は聞き始めると
  // 配色を送るので、そのたびに高さを知らせ直す
  reportHeight();
});

new ResizeObserver(reportHeight).observe(document.documentElement);

host.postMessage({ type: '${MESSAGE.ready}' }, '*');`;

// 書き換えた css を受け取り、例の中で起きたエラーと、止めたものを知らせる。sandbox が黙って無視する alert の仲間も、
// 呼ばれたら知らせる。
// 文書を読んでいる途中のエラーも拾うので、module にせず head で動かす。css を差し替えても文書は読み直さないので、
// エラーは数え直さず、止めたものだけを知らせ直す。BRIDGE_SCRIPT と同じく、字を変えると古いタブで止まるので、直したく
// なる読者向けの文は入れず、種類と相手だけを送る。
// リンクとフォームの送信は、文書が替わる前に止める。替わろうとすると、Chromium では例がブラウザのエラーのページに
// なって戻らない。# のリンクも、srcdoc の文書では埋め込む側の URL へ向かうので、about:srcdoc に付け替えて文書の
// 中を動かす。例の html に id="matches" の要素があると window.matches がその要素になるので、関数かを確かめる。
// form.method も、name="method" の欄があるとその欄になるので、属性で読む
export const EDIT_BRIDGE_SCRIPT = `{
  const editor = window.parent;
  const sent = new Set();
  const send = (message) => {
    const key = JSON.stringify(message);
    if (sent.size === 20 || sent.has(key)) return;
    sent.add(key);
    editor.postMessage(message, '*');
  };
  const block = (by, what) => send({ type: '${MESSAGE.blocked}', by, what });
  const report = (error, line) => send({ type: '${MESSAGE.error}', message: String(error).slice(0, 500), line });
  addEventListener('error', (event) => report(event.error ?? event.message, event.lineno));
  addEventListener('unhandledrejection', (event) => report(event.reason));
  addEventListener('securitypolicyviolation', ({ disposition, effectiveDirective, blockedURI }) => {
    if (disposition === 'enforce' && blockedURI !== 'eval') block(effectiveDirective, blockedURI);
  });
  addEventListener('message', (event) => {
    if (event.source !== editor || event.data?.type !== '${MESSAGE.css}') return;
    for (const key of sent) if (key.includes('${MESSAGE.blocked}')) sent.delete(key);
    document.querySelector('style[data-example]')?.replaceChildren(event.data.css);
  });
  addEventListener('click', (event) => {
    const link = event.composedPath().find((node) => typeof node.matches === 'function' && node.matches(':any-link'));
    const keepsDocument = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link?.isContentEditable;
    if (!link || keepsDocument || event.defaultPrevented) return;
    event.preventDefault();
    const href = link.getAttribute('href') ?? link.getAttribute('xlink:href');
    if (href.startsWith('#')) location.replace('about:srcdoc' + href);
    else block('navigation', href);
  });
  addEventListener('submit', (event) => {
    const { target: form, submitter } = event;
    const method = submitter?.formMethod || form.getAttribute('method')?.toLowerCase();
    if (method === 'dialog' || event.defaultPrevented) return;
    event.preventDefault();
    block('form-action', submitter?.getAttribute('formaction') ?? form.getAttribute('action') ?? '');
  });
  for (const name of ['alert', 'confirm', 'print', 'prompt']) {
    const original = window[name];
    window[name] = () => {
      block('call', name);
      return original();
    };
  }
}`;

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
