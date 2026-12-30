// js は例の JS か、tsx を React ごと束ねた JS
export type DemoSource = { html: string; css: string; js: string };

// js は文書に書かず、別のファイルから読ませる。beforeCss は文書の頭から css の手前まで、script はその js を読む script で、
// js の無い例では空
export type DocumentParts = Omit<DemoSource, 'js'> & {
  beforeCss: string;
  script: string;
};

// 例の文書は origin を持たず、CSP の 'self' は Firefox で埋め込む側の origin に当たらないので、origin そのものを
// 書く。origin は開く場所で違うので、文書はこの値で書き出し、iframe に入れる前に、埋め込む側が置き換える。置き換え忘れた
// 文書は、どこにも当たらないこの値のままで、画像も音源も読まない
export const ORIGIN_PLACEHOLDER = 'https://k8o-demo-origin.invalid';

// 例のコードを囲む字。文書を書くときと切り分けるときに同じ字を使う
export const CSS_START = '<style data-example>\n';
const CSS_END = '\n</style>\n';
const HTML_START = '\n</head>\n<body>\n';
const HTML_END = '\n</body>\n</html>\n';

// </style は例の CSS の途中で要素を閉じるので、文字列やコメントの中なら同じ意味の字に替える
const escapeForStyle = (css: string): string =>
  css.replaceAll(/<\/(?=style)/giu, String.raw`<\/`);

export const joinDocument = (parts: DocumentParts): string =>
  [
    parts.beforeCss,
    escapeForStyle(parts.css),
    CSS_END,
    parts.script,
    HTML_START,
    parts.html,
    HTML_END,
  ].join('');

export const splitDocument = (document: string): DocumentParts => {
  const styleTag = document.indexOf(CSS_START);
  const cssStart = styleTag + CSS_START.length;
  const cssEnd = document.indexOf(CSS_END, cssStart);
  const scriptStart = cssEnd + CSS_END.length;
  const scriptEnd = document.indexOf(HTML_START, scriptStart);
  if (
    [styleTag, cssEnd, scriptEnd].includes(-1) ||
    !document.endsWith(HTML_END)
  ) {
    throw new Error(
      'buildDemoDocument が書いた文書ではないので、切り分けられない',
    );
  }
  return {
    beforeCss: document.slice(0, cssStart),
    css: document.slice(cssStart, cssEnd),
    script: document.slice(scriptStart, scriptEnd),
    html: document.slice(scriptEnd + HTML_START.length, -HTML_END.length),
  };
};
