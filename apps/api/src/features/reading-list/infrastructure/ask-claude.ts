import Anthropic from '@anthropic-ai/sdk';
import type {
  BetaMessage,
  MessageCreateParamsNonStreaming,
} from '@anthropic-ai/sdk/resources/beta/messages';

const TIMEOUT_MS = 60_000;

type ClaudeQuestion = Pick<
  MessageCreateParamsNonStreaming,
  'max_tokens' | 'model' | 'output_config' | 'system' | 'thinking'
> & { prompt: string };

export type ClaudeAnswer = Pick<BetaMessage, 'stop_details' | 'stop_reason'> & {
  text: string;
};

// 拒否された・途中で切れた答えも返すので、text を使う前に stop_reason を見る。API の呼び出しが
// 失敗したとき（鍵の不備・支出上限・障害・時間切れ）は投げる
export async function askClaude({
  prompt,
  ...params
}: ClaudeQuestion): Promise<ClaudeAnswer> {
  const client = new Anthropic({ maxRetries: 1 });
  const { content, stop_details, stop_reason } =
    await client.beta.messages.create(
      {
        ...params,
        messages: [{ role: 'user', content: prompt }],
        // 技術記事（脆弱性の解説や LLM の開発など）が誤って拒否されたとき、拒否の種類に
        // よっては Claude API 側で別のモデルに切り替えて答えさせる
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      },
      // SDK の timeout は1回ごとに数え直すので、やり直しも含めた全体を signal で区切る
      { signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
  return {
    stop_details,
    stop_reason,
    text: content
      .map((block) => (block.type === 'text' ? block.text : ''))
      .join(''),
  };
}
