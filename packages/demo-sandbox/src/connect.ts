import { MESSAGE, readFrameMessage } from './messages.ts';
import type { FrameMessage } from './messages.ts';

export type ColorScheme = 'light' | 'dark';

export type Connection = {
  sendColorScheme: (colorScheme: ColorScheme) => void;
  close: () => void;
};

// iframe 1つとのやりとり。相手は sandbox で origin を持たないので、送り主は event.source で確かめる
export const connectFrame = (
  frame: HTMLIFrameElement,
  onEvent: (event: FrameMessage) => void,
): Connection => {
  const listen = (event: MessageEvent<unknown>): void => {
    if (event.source !== frame.contentWindow) return;
    const message = readFrameMessage(event.data);
    if (message !== undefined) onEvent(message);
  };

  addEventListener('message', listen);

  return {
    sendColorScheme: (colorScheme) => {
      frame.contentWindow?.postMessage(
        { type: MESSAGE.colorScheme, colorScheme },
        '*',
      );
    },
    close: () => {
      removeEventListener('message', listen);
    },
  };
};
