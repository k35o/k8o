import type { LiveDemoEvent } from '@repo/demo-sandbox/live-demo';

type EventOf<T extends LiveDemoEvent['type']> = Extract<
  LiveDemoEvent,
  { type: T }
>;

const describeBlocked = ({ kind, what }: EventOf<'blocked'>): string => {
  // 例の js は、好きな字を行き先として送れる。URL に書けない字があれば行き先を出さず、サイトの知らせに見える文を作らせない。
  // Chromium は、data: や blob: のページを開こうとしたときの行き先を空で知らせる。… は、長い行き先を切った印
  const where = /^[\x21-\x7E]+…?$/u.test(what) ? `（${what}）` : '';
  switch (kind) {
    case 'inline-script':
      return 'HTML に書いた JS は動きません。動くのは js の欄のコードだけです';
    case 'navigation':
      return `ほかのページ${where}へは移れません`;
    case 'call':
      // 例の js は、好きな字を名前として送れる。エラーと同じに js と付け、サイトの知らせと見分けられるようにする
      return `js: ${what}() は、この欄では使えません`;
    case 'form':
      return 'フォームの送信は、この欄ではできません';
    case 'external-script':
    case 'resource':
      if (what === 'data') return 'data: の URL は、この欄では読み込めません';
      if (what === 'blob') {
        return 'blob: の URL は、この欄では画像にしか使えません';
      }
      return kind === 'resource'
        ? `外との通信や読み込みは、この欄ではできません${where}`
        : `外の JS は、この欄では読み込めません${where}`;
  }
};

const describeLine = (line: number | undefined): string =>
  line === undefined ? '' : ` ${line.toString()} 行目`;

// 例の js が投げた字をそのまま出すので、行が分からなくても js と付け、サイトの知らせと見分けられるようにする
export const describeProblem = (
  event: EventOf<'error' | 'blocked'>,
  isDraftRunning: boolean,
): string => {
  if (event.type === 'blocked') return describeBlocked(event);
  // 欄の js をまだ動かしていないと、エラーの行は、欄の行と合わない
  const script = isDraftRunning ? 'js' : '今の結果の js';
  return `${script}${describeLine(event.line)}: ${event.message}`;
};

export const describeUnreadable = ({
  message,
  line,
}: EventOf<'unreadable'>): string =>
  `書き換えた JS に読めない所があるので、動かしていません。js${describeLine(line)}: ${message}`;

export const FAILURE_TEXT = {
  stuck:
    'JS から返事が無いので、書き換えた JS を使わない結果に戻しました。終わらない処理があれば直してください。直しても動かないときは、通信の状態を確かめ、このサイトのほかのタブを閉じてください。',
  unreachable:
    '書き換えた JS を動かすファイルを読み込めませんでした。html と css の書き換えは、このまま試せます。何度実行しても同じ案内が出るときは、書き換えたコードをコピーしてから、ページを再読み込みしてください。',
} as const satisfies Record<EventOf<'failed'>['reason'], string>;
