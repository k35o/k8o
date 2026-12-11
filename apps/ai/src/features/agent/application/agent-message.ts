import { formatDate } from '@repo/helpers/date/format';
import type { InferUITools, UIMessage } from 'ai';

import { truncateChars } from '@/shared/truncate-chars';

import type { agentTools } from './tools';

export type RunEnd =
  | 'completed'
  | 'step-limit'
  | 'budget'
  | 'refused'
  | 'length'
  | 'failed'
  | 'stopped'
  | 'timeout';

type AgentMessageMetadata = { end?: RunEnd };

// 送信日時は時刻ではなく Claude に送る文で持つ。送るたびに時刻から整形すると、整形を変えたときに
// 保存済みのスレッドの履歴が1字ずれ、そこから後ろの thinking が落ちるため
type AgentDataTypes = { 'sent-at': string; 'previous-end': string };

export type AgentUIMessage = UIMessage<
  AgentMessageMetadata,
  AgentDataTypes,
  InferUITools<typeof agentTools>
>;

// system に今日の日付を入れると日ごとに system が変わり、既存のスレッドの thinking が落ちるので、
// 利用者の発言ごとに送信日時を添えて日付を伝える
export const withSentAt = (
  message: AgentUIMessage,
  now: number,
): AgentUIMessage => ({
  ...message,
  parts: [
    {
      type: 'data-sent-at',
      data: `送信日時: ${formatDate(new Date(now), 'yyyy-MM-dd（E）HH:mm')} JST`,
    },
    ...message.parts,
  ],
});

const PREVIOUS_END_NOTES = {
  stopped: '利用者が途中で止めた',
  'step-limit': 'ステップの上限に達し、途中のまま止まった',
  budget: '今月の予算に達し、途中のまま止まった',
  failed: 'エラーで途中のまま止まった',
  refused: '回答を控えて止まった',
  length: '出力の上限に達し、途中のまま止まった',
  timeout: '時間の上限に達し、途中のまま止まった',
} as const satisfies Record<Exclude<RunEnd, 'completed'>, string>;

// system はスレッドの間変えられないので、前の実行が止まった理由は次の発言に添えて伝える
export const withPreviousEnd = (
  message: AgentUIMessage,
  history: readonly AgentUIMessage[],
): AgentUIMessage => {
  const end = history.at(-1)?.metadata?.end;
  if (end === undefined || end === 'completed') {
    return message;
  }
  return {
    ...message,
    parts: [
      {
        type: 'data-previous-end',
        data: `前の返答の終わり: ${PREVIOUS_END_NOTES[end]}`,
      },
      ...message.parts,
    ],
  };
};

export const messageTextOf = (message: AgentUIMessage): string =>
  message.parts
    .flatMap((part) => (part.type === 'text' ? [part.text] : []))
    .join('\n');

const MAX_TITLE_CHARS = 40;

export const threadTitleFrom = (message: AgentUIMessage): string => {
  const text = message.parts
    .flatMap((part) => (part.type === 'text' ? [part.text] : []))
    .join(' ')
    .replaceAll(/\s+/gu, ' ')
    .trim();
  return truncateChars(text, MAX_TITLE_CHARS);
};
