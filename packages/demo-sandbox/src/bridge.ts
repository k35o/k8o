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
