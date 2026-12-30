import { READY_SCRIPT, RUNNER_DEMO_SCRIPT } from './bridge.ts';
import {
  joinDocument,
  ORIGIN_PLACEHOLDER,
  splitDocument,
} from './document-parts.ts';
import type { DemoSource, DocumentParts } from './document-parts.ts';

// 見張りを入れられなかった js。どこでも動かさない
export type UnreadableJs = { message: string; line: number | undefined };

// 実行ページへ送る文書。見張りのファイルを読めなければ（公開し直したあとの古いタブなど）undefined
export type RunnerDocument = Promise<string | UnreadableJs | undefined>;

// 1回ぶんの実行。同じコードで動かし直すときも、新しく作る
export type Run = {
  id: string;
  html: string;
  js: string;
  // 文書の中で js の1行目より前にある行の数。js を別に読ませる実行ページでは0
  scriptLine: number;
} & (
  | { place: 'srcdoc'; document: string }
  | { place: 'runner'; document: RunnerDocument }
);

// html に書いた script を動かさないように、橋渡しと例の js の script にだけ nonce を付ける。埋め込む側の CSP のハッシュ
// だけでは、サイトのどこかに書いてある script と同じ字のものが動く
const withNonce = (parts: DocumentParts): DocumentParts => {
  const nonce = crypto.randomUUID();
  const mark = (text: string): string =>
    text.replaceAll('<script', `<script nonce="${nonce}"`);
  return {
    ...parts,
    beforeCss: mark(
      parts.beforeCss.replace(
        "script-src 'unsafe-inline'",
        `script-src 'nonce-${nonce}'`,
      ),
    ),
    beforeJs: mark(parts.beforeJs),
  };
};

// js は文書に直に書かず、data: の URL から読ませる。直に書くと、Safari が、イベントやタイマーの中で起きたエラーの文と行を伏せる。
// ready を送る橋渡しより先に動かし、固まった js からは ready が届かないようにする。js の頭でも ready を送るのは、js が最初の
// 処理で document.open() を呼ぶと、そのあとの橋渡しが動かず、枠も読み終わらないため
const forRunner = (parts: DocumentParts, js: string): DocumentParts => {
  const url = `data:text/javascript;charset=utf-8,${encodeURIComponent(READY_SCRIPT + js.toWellFormed())}`;
  return withNonce({
    ...parts,
    beforeCss: parts.beforeCss
      .replace(
        '<script>',
        `<script>\n${RUNNER_DEMO_SCRIPT}\n</script>\n<script>`,
      )
      .replace(
        '<script type="module">',
        `<script type="module" src="${url}"></script>\n<script type="module">`,
      ),
    js: '',
  });
};

// acorn の構文エラーは、文の終わりに「(行:桁)」を付ける。入れ子が深すぎる js では、行の無いスタックのあふれになる
const SYNTAX_ERROR = /^(?<message>.*) \((?<line>\d+):\d+\)$/su;

const buildRunnerDocument = async (parts: DocumentParts): RunnerDocument => {
  const loaded = await import('./time-limit.ts').catch(() => undefined);
  if (loaded === undefined) return undefined;
  try {
    const js = loaded.addTimeLimit(parts.js);
    return joinDocument(forRunner(parts, js)).replaceAll(
      ORIGIN_PLACEHOLDER,
      location.origin,
    );
  } catch (error) {
    const text = String(error);
    const { message = text, line } = SYNTAX_ERROR.exec(text)?.groups ?? {};
    return { message, line: line === undefined ? undefined : Number(line) };
  }
};

// document は buildDemoDocument が書いた文書。js が元のままなら、埋め込む側の CSP がハッシュで許した字のまま srcdoc で
// 動かす。書き換えた js は、1秒たっても終わらない処理を止める見張りを入れて、実行ページで動かす
export const prepareRun = (document: string, source: DemoSource): Run => {
  const original = splitDocument(document);
  const parts = { ...original, ...source };
  const { html, css, js } = source;
  const run = { id: crypto.randomUUID(), html, js };
  if (js !== original.js) {
    return {
      ...run,
      scriptLine: 0,
      place: 'runner',
      document: buildRunnerDocument(parts),
    };
  }
  return {
    ...run,
    scriptLine: (parts.beforeCss + css + parts.beforeJs).split('\n').length - 1,
    place: 'srcdoc',
    document: joinDocument(withNonce(parts)),
  };
};
