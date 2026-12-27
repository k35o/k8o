import type { LiveDemoEvent } from '@repo/demo-sandbox/live-demo';

type EventOf<T extends LiveDemoEvent['type']> = Extract<
  LiveDemoEvent,
  { type: T }
>;

// 例の js が投げた字をそのまま出すので、行が分からなくても js の印を付け、サイトの知らせと見分けられるようにする
const describeError = ({ message, line }: EventOf<'error'>): string =>
  `js${line === undefined ? '' : ` ${line.toString()} 行目`}: ${message}`;

const describeBlocked = ({ kind, what }: EventOf<'blocked'>): string => {
  // Chromium は、data: や blob: のページを開こうとしたときの行き先を空で知らせる
  const where = what === '' ? '' : `（${what}）`;
  switch (kind) {
    case 'inline-script':
      return 'HTML に書いた JS は動きません';
    case 'external-script':
      return `外の JS は、この欄では読み込めません${where}`;
    case 'navigation':
      return `ほかのページ${where}へは移れません`;
    case 'call':
      return `${what}() は、この欄では使えません`;
    case 'form':
      return 'フォームの送信は、この欄ではできません';
    case 'resource':
      return what === 'data'
        ? 'data: の URL は、この欄では読み込めません'
        : `外との通信や読み込みは、この欄ではできません${where}`;
  }
};

export const describeProblem = (event: LiveDemoEvent): string =>
  event.type === 'error' ? describeError(event) : describeBlocked(event);
