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
type AgentDataTypes = { 'sent-at': string };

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
