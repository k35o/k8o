// 例・実行ページ・埋め込む側のあいだの postMessage の合図。例と実行ページの中で動く script には、この値を字のまま埋め込む
export const MESSAGE = {
  // 例から埋め込む側へ
  ready: 'k8o-demo:ready',
  height: 'k8o-demo:height',
  error: 'k8o-demo:error',
  blocked: 'k8o-demo:blocked',
  // 埋め込む側から例へ
  colorScheme: 'k8o-demo:color-scheme',
  css: 'k8o-demo:css',
  // 実行ページから埋め込む側へ
  runnerReady: 'k8o-runner:ready',
  // 埋め込む側から実行ページへ。document に、動かす例の文書を入れる
  run: 'k8o-runner:run',
} as const;

export type FrameMessage =
  | { type: typeof MESSAGE.ready }
  | { type: typeof MESSAGE.height; height: number }
  | { type: typeof MESSAGE.error; message: string; line: number | undefined }
  // by は、止めた CSP の指定か、ほかのページへの移動（navigation）か、関数の呼び出し（call）。what は、その行き先か名前
  | { type: typeof MESSAGE.blocked; by: string; what: string }
  | { type: typeof MESSAGE.runnerReady };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export const MAX_TEXT_LENGTH = 500;

// 例の js は橋渡しを通さずに合図を送れるので、エラーの文も行き先も、長さに限りが無い
const shorten = (text: string): string =>
  text.length > MAX_TEXT_LENGTH ? `${text.slice(0, MAX_TEXT_LENGTH)}…` : text;

export const readFrameMessage = (data: unknown): FrameMessage | undefined => {
  if (!isRecord(data)) return undefined;
  const { type, height, message, line, by, what } = data;
  if (type === MESSAGE.ready || type === MESSAGE.runnerReady) return { type };
  if (
    type === MESSAGE.height &&
    typeof height === 'number' &&
    Number.isFinite(height) &&
    height >= 0
  ) {
    return { type, height };
  }
  if (type === MESSAGE.error && typeof message === 'string') {
    return {
      type,
      message: shorten(message),
      line: typeof line === 'number' ? line : undefined,
    };
  }
  if (
    type === MESSAGE.blocked &&
    typeof by === 'string' &&
    typeof what === 'string'
  ) {
    return { type, by: shorten(by), what: shorten(what) };
  }
  return undefined;
};
