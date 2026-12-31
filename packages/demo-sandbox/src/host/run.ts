import {
  joinDocument,
  ORIGIN_PLACEHOLDER,
  splitDocument,
} from '../document-parts.ts';
import type { DemoSource, DocumentParts } from '../document-parts.ts';
import { READY_SCRIPT, RUNNER_DEMO_SCRIPT } from '../in-demo/runner-bridge.ts';

// 見張りを入れられなかった js。どこでも動かさない
export type UnreadableJs = { message: string; line: number | undefined };

// 実行ページへ送る文書。見張りのファイルを読めなければ（公開し直したあとの古いタブなど）undefined
export type RunnerDocument = Promise<string | UnreadableJs | undefined>;

// 1回ぶんの実行。同じコードで動かし直すときも、新しく作る
export type Run = {
  id: string;
  html: string;
  js: string;
} & (
  | { place: 'srcdoc'; document: string }
  | { place: 'runner'; document: RunnerDocument }
);

// js を読む script を、ready を送る橋渡しより先に動かし、js が動くまで結果を見せない。固まった js からは ready が届かない。
// html に書いた script を動かさないように、橋渡しと js の script にだけ nonce を付ける。埋め込む側の CSP だけでは、サイトに
// ある js のファイルと、サイトのどこかに書いてある script と同じ字のものが動く
const arrange = (parts: DocumentParts, script: string): DocumentParts => {
  const nonce = crypto.randomUUID();
  return {
    ...parts,
    beforeCss: parts.beforeCss
      .replace(/script-src [^;]*/u, `script-src 'nonce-${nonce}'`)
      .replace(
        '<script type="module">',
        (bridge) => `${script}${script === '' ? '' : '\n'}${bridge}`,
      )
      .replaceAll('<script', `<script nonce="${nonce}"`),
    script: '',
  };
};

// js は data: の URL から読ませる。文書に直に書くと、Safari が、イベントやタイマーの中で起きたエラーの文と行を伏せる。
// js の頭でも ready を送るのは、js が最初の処理で document.open() を呼ぶと、そのあとの橋渡しが動かず、枠も読み終わらないため
const forRunner = (parts: DocumentParts, js: string): DocumentParts => {
  const url = `data:text/javascript;charset=utf-8,${encodeURIComponent(READY_SCRIPT + js.toWellFormed())}`;
  return arrange(
    {
      ...parts,
      beforeCss: parts.beforeCss.replace(
        '<script>',
        `<script>\n${RUNNER_DEMO_SCRIPT}\n</script>\n<script>`,
      ),
    },
    `<script type="module" src="${url}"></script>`,
  );
};

// acorn の構文エラーは、文の終わりに「(行:桁)」を付ける。入れ子が深すぎる js では、行の無いスタックのあふれになる
const SYNTAX_ERROR = /^(?<message>.*) \((?<line>\d+):\d+\)$/su;

const buildRunnerDocument = async (
  parts: DocumentParts,
  source: string,
): RunnerDocument => {
  const loaded = await import('./time-limit.ts').catch(() => undefined);
  if (loaded === undefined) return undefined;
  try {
    const js = loaded.addTimeLimit(source);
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

// 記事に書いた例。document は buildDemoDocument が書いた文書で、js はその文書が読む js
export type Demo = { document: string; js: string };

// js が元のままなら、文書が読む、埋め込む側の CSP が許したファイルのまま srcdoc で動かす。書き換えた js は、1秒たっても
// 終わらない処理を止める見張りを入れて、実行ページで動かす
export const prepareRun = (demo: Demo, source: DemoSource): Run => {
  const { html, css, js } = source;
  const parts = { ...splitDocument(demo.document), html, css };
  const run = { id: crypto.randomUUID(), html, js };
  return js === demo.js
    ? {
        ...run,
        place: 'srcdoc',
        document: joinDocument(arrange(parts, parts.script)),
      }
    : { ...run, place: 'runner', document: buildRunnerDocument(parts, js) };
};
