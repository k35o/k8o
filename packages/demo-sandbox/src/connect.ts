import { MESSAGE, readFrameMessage } from './messages.ts';
import type { FrameMessage } from './messages.ts';

export type ColorScheme = 'light' | 'dark';

export type Connection = {
  // css は、文書を読み直さずに差し替えるときだけ渡す
  send: (latest: {
    colorScheme: ColorScheme;
    css?: string | undefined;
  }) => void;
  close: () => void;
};

// iframe 1つとのやりとり。相手は sandbox で origin を持たないので、送り主は event.source で確かめる
export const connectFrame = (
  frame: HTMLIFrameElement,
  onEvent: (event: FrameMessage) => void,
): Connection => {
  const post = (message: Readonly<Record<string, unknown>>): void => {
    frame.contentWindow?.postMessage(message, '*');
  };

  const listen = (event: MessageEvent<unknown>): void => {
    if (event.source !== frame.contentWindow) return;
    const message = readFrameMessage(event.data);
    if (message !== undefined) onEvent(message);
  };

  // 例がほかのページへ移ろうとして止まると、違反は例ではなく、枠を持つ文書に届く
  const listenViolation = ({
    effectiveDirective,
    blockedURI,
  }: SecurityPolicyViolationEvent): void => {
    if (effectiveDirective !== 'frame-src') return;
    onEvent({ type: MESSAGE.blocked, by: 'navigation', what: blockedURI });
  };

  addEventListener('message', listen);
  addEventListener('securitypolicyviolation', listenViolation);

  return {
    send: ({ colorScheme, css }) => {
      post({ type: MESSAGE.colorScheme, colorScheme });
      if (css !== undefined) post({ type: MESSAGE.css, css });
    },
    close: () => {
      removeEventListener('message', listen);
      removeEventListener('securitypolicyviolation', listenViolation);
    },
  };
};
