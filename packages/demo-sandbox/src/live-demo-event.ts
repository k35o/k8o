import type { FrameEvent } from './connect.ts';
import { MESSAGE } from './messages.ts';
import type { Run } from './run.ts';

// Chromium は消した iframe のプロセスを約10秒残し、そのあいだに作り直すと固まった側に戻る
const RETRY_AFTER_MS = 11_000;

type BlockedKind =
  | 'inline-script'
  | 'external-script'
  | 'navigation'
  | 'call'
  | 'form'
  | 'resource';

export type LiveDemoEvent =
  | { type: 'error'; message: string; line: number | undefined }
  // 書き換えた js の構文が読めない。run は動かず、前の結果が見えたままになる
  | { type: 'unreadable'; message: string; line: number | undefined }
  // 例の中で止めたもの。what は、読み込む先か移る先の URL か、呼んだ関数の名前。data: のような URL は、種類（data）だけになる
  | { type: 'blocked'; kind: BlockedKind; what: string }
  // 書き換えた js から返事が無いか、動かすページか見張りを読めなかった。retryAfterMs がたつまで、書き換えた js を動かし直さない
  | {
      type: 'failed';
      reason: 'unreachable' | 'stuck';
      retryAfterMs: number;
    };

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
  message: FrameEvent,
  { scriptLine }: Pick<Run, 'scriptLine'>,
): LiveDemoEvent | undefined => {
  switch (message.type) {
    case MESSAGE.error: {
      // 高さを測る橋渡しの script が起こす。残りは次の描画で届くので、例のコードの失敗ではない
      if (message.message.startsWith('ResizeObserver loop')) return undefined;
      const line = (message.line ?? 0) - scriptLine;
      return {
        type: 'error',
        // Firefox は、例外の文に js の URL を入れることがある。実行ページの js では、見張りまで含めたコードの全文になる
        message: message.message.replace(/ {2}location: "JS frame .*$/su, ']'),
        line: line > 0 ? line : undefined,
      };
    }
    case 'unreadable':
      return message;
    case MESSAGE.blocked:
      // 組み立てられなかった WebAssembly は、js のエラーとしても届く
      if (message.what === 'wasm-eval') return undefined;
      return { type: 'blocked', kind: kindOf(message), what: message.what };
    case 'failed':
      return { ...message, retryAfterMs: RETRY_AFTER_MS };
    case MESSAGE.ready:
    case MESSAGE.height:
      return undefined;
  }
};
