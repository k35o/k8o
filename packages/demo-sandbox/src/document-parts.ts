// js は例の JS か、tsx を React ごと束ねた JS
export type DemoSource = { html: string; css: string; js: string };

// beforeCss は文書の頭から css の手前まで、beforeJs は css と js のあいだ
export type DocumentParts = DemoSource & {
  beforeCss: string;
  beforeJs: string;
};

// 例の文書は origin を持たず、CSP の 'self' は Firefox で埋め込む側の origin に当たらないので、origin そのものを
// 書く。origin は開く場所で違うので、文書はこの値で書き出し、iframe に入れる前に、埋め込む側が置き換える。置き換え忘れた
// 文書は、どこにも当たらないこの値のままで、画像も音源も読まない
export const ORIGIN_PLACEHOLDER = 'https://k8o-demo-origin.invalid';

// 例の3つのコードを囲む字。文書を書くときと切り分けるときに同じ字を使う
export const CSS_START = '<style data-example>\n';
export const BETWEEN_CSS_AND_JS =
  '\n</style>\n<script type="module" data-example>\n';
const JS_END = '\n</script>\n</head>\n<body>\n';
const HTML_END = '\n</body>\n</html>\n';

// </style と </script は例のコードの途中で要素を閉じ、<!-- は、後ろに <script が続くと </script> を効かなくする。
// どれも、文字列・正規表現・テンプレート（String.raw を除く）・コメントの中なら同じ意味の字に替える。<!-- は < を
// 替えると、正規表現の後読み (?<!--) が構文エラーになるので、終わりの - を替える
const escapeForStyle = (css: string): string =>
  css.replaceAll(/<\/(?=style)/giu, String.raw`<\/`);

export const escapeForScript = (js: string): string =>
  js
    .replaceAll(/<\/(?=script)/giu, String.raw`<\/`)
    .replaceAll('<!--', String.raw`<!-\x2D`);

export const joinDocument = (parts: DocumentParts): string =>
  [
    parts.beforeCss,
    escapeForStyle(parts.css),
    parts.beforeJs,
    escapeForScript(parts.js),
    JS_END,
    parts.html,
    HTML_END,
  ].join('');

export const splitDocument = (document: string): DocumentParts => {
  const styleTag = document.indexOf(CSS_START);
  const cssStart = styleTag + CSS_START.length;
  const cssEnd = document.indexOf(BETWEEN_CSS_AND_JS, cssStart);
  const jsStart = cssEnd + BETWEEN_CSS_AND_JS.length;
  const jsEnd = document.indexOf(JS_END, jsStart);
  if ([styleTag, cssEnd, jsEnd].includes(-1) || !document.endsWith(HTML_END)) {
    throw new Error(
      'buildDemoDocument が書いた文書ではないので、切り分けられない',
    );
  }
  return {
    beforeCss: document.slice(0, cssStart),
    css: document.slice(cssStart, cssEnd),
    beforeJs: BETWEEN_CSS_AND_JS,
    js: document.slice(jsStart, jsEnd),
    html: document.slice(jsEnd + JS_END.length, -HTML_END.length),
  };
};
