// 例と埋め込む側のあいだの postMessage の合図。例の中の script（bridge.ts）には、この値を字のまま埋め込む
export const MESSAGE = {
  // 例から埋め込む側へ
  ready: 'k8o-demo:ready',
  height: 'k8o-demo:height',
  error: 'k8o-demo:error',
  blocked: 'k8o-demo:blocked',
  // 埋め込む側から例へ
  colorScheme: 'k8o-demo:color-scheme',
  css: 'k8o-demo:css',
} as const;

export type FrameMessage =
  | { type: typeof MESSAGE.ready }
  | { type: typeof MESSAGE.height; height: number };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export const readFrameMessage = (data: unknown): FrameMessage | undefined => {
  if (!isRecord(data)) return undefined;
  const { type, height } = data;
  if (type === MESSAGE.ready) return { type };
  if (
    type === MESSAGE.height &&
    typeof height === 'number' &&
    Number.isFinite(height) &&
    height >= 0
  ) {
    return { type, height };
  }
  return undefined;
};
