import { runnerPolicy } from '../csp.ts';
import { MAX_TEXT_LENGTH, MESSAGE } from '../messages.ts';

// 書き換えた js を動かすページと、その応答の頭。埋め込むサイトとは別のサイトに置く。埋め込むのは site（埋め込むサイトの
// origin）だけに、例の画像・音源・フォントを読むのは、その中の DEMO_ASSETS だけに限る。頭の sandbox が効いていないとき、
// 最上位で開かれたとき、ほかのサイトに埋め込まれたときは、何も動かさない
export const runnerPage = (
  site: string,
): { html: string; headers: Readonly<Record<string, string>> } => ({
  headers: {
    'Content-Security-Policy': runnerPolicy(site),
    // CSP では止まらない、WebRTC・preconnect・<link rel="prerender"> のため（効くのは Chromium だけ）
    'Connection-Allowlist': `("${site}")`,
    // 304 は頭を替えないことがあり、頭だけを直した版が、前に開いた読者に届かない
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex',
    'Referrer-Policy': 'no-referrer',
    // 小窓は、断らないと、例の中を1回押させるだけで、ほかのタブの上に出たまま残る（効くのは Chromium だけ）
    'Permissions-Policy':
      'camera=(), microphone=(), geolocation=(), picture-in-picture=()',
  },
  // <meta> の frame-src は、頭の default-src が欠けたときに、例が location で外へ移るのを止める
  html: `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="frame-src 'none'">
<title>動く例の実行ページ</title>
<base href="${site}/">
<style>
:root { color-scheme: light dark; }
html, body { margin: 0; block-size: 100%; }
iframe { display: block; inline-size: 100%; block-size: 100%; border: 0; }
</style>
</head>
<body>
<script>
if (parent !== self && self.origin === 'null') {
  let demo;
  const tell = (message) => parent.postMessage(message, '${site}');
  // 例の js は、鍵の衝突する Set のように、読み戻すだけで何秒もかかる値も送れる。そのまま渡すと、受け取る記事が
  // 止まるので、字と数だけを、記事が切る長さより1字だけ長く写す
  const relay = (data) => {
    const message = {};
    for (const name of ['type', 'height', 'message', 'line', 'by', 'what']) {
      const value = data?.[name];
      if (typeof value === 'number') message[name] = value;
      if (typeof value === 'string') message[name] = value.slice(0, ${MAX_TEXT_LENGTH + 1});
    }
    if (message.type === '${MESSAGE.ready}') demo.onload = null;
    tell(message);
  };
  const run = (srcdoc) => {
    demo = document.createElement('iframe');
    demo.sandbox = 'allow-scripts allow-forms';
    demo.title = '動く例';
    demo.srcdoc = srcdoc;
    // Chromium では、例の js が最初の処理でほかのページへ移ろうとすると、例の ready が届く前に枠の文書が替わり、source が
    // null になって送り主を確かめられない。止めたときも移ったときも枠は読み終わるので、まだ届いていなければここで送る
    demo.onload = () => tell({ type: '${MESSAGE.ready}' });
    document.body.replaceChildren(demo);
  };
  addEventListener('message', ({ source, origin, data }) => {
    if (source === parent && origin === '${site}') {
      if (data.type === '${MESSAGE.run}') run(data.document);
      else demo?.contentWindow.postMessage(data, '*');
    } else if (demo && source === demo.contentWindow) {
      relay(data);
    }
  });
  // 例が location で移ろうとして止まると、違反は例ではなく、枠を持つこのページに届く
  addEventListener('securitypolicyviolation', ({ effectiveDirective, blockedURI }) => {
    if (effectiveDirective !== 'frame-src') return;
    tell({ type: '${MESSAGE.blocked}', by: 'navigation', what: blockedURI });
  });
  tell({ type: '${MESSAGE.runnerReady}' });
}
</script>
</body>
</html>
`,
});
