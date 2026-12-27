import { MESSAGE } from './messages.ts';
import type { FrameMessage } from './messages.ts';
import type { Run } from './run.ts';

type BlockedKind =
  | 'inline-script'
  | 'external-script'
  | 'navigation'
  | 'call'
  | 'form'
  | 'resource';

export type LiveDemoEvent =
  | { type: 'error'; message: string; line: number | undefined }
  // 例の中で止めたもの。what は、読み込む先か移る先の URL か、呼んだ関数の名前。data: のような URL は、種類（data）だけになる
  | { type: 'blocked'; kind: BlockedKind; what: string };

const kindOf = ({ by, what }: { by: string; what: string }): BlockedKind => {
  // 例の橋渡しは、javascript: のリンクも、ほかのページへのリンクと同じに止める
  if (by === 'navigation') {
    return /^\s*javascript:/iu.test(what) ? 'inline-script' : by;
  }
  if (by === 'call') return by;
  if (by === 'form-action') return 'form';
  if (!by.startsWith('script-src')) return 'resource';
  return what === 'inline' ? 'inline-script' : 'external-script';
};

export const toLiveDemoEvent = (
  message: FrameMessage,
  { scriptLine }: Pick<Run, 'scriptLine'>,
): LiveDemoEvent | undefined => {
  switch (message.type) {
    case MESSAGE.error: {
      // 高さを測る橋渡しの script が起こす。残りは次の描画で届くので、例のコードの失敗ではない
      if (message.message.startsWith('ResizeObserver loop')) return undefined;
      const line = (message.line ?? 0) - scriptLine;
      return {
        type: 'error',
        message: message.message,
        line: line > 0 ? line : undefined,
      };
    }
    case MESSAGE.blocked:
      return { type: 'blocked', kind: kindOf(message), what: message.what };
    case MESSAGE.ready:
    case MESSAGE.height:
      return undefined;
  }
};
