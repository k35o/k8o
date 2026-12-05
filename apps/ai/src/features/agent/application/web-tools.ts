import { anthropic } from '@ai-sdk/anthropic';
import type { InferToolOutput } from 'ai';

// dynamic filtering のある版（_20260209 以降）は中で code execution が動き、第三者の文が平文で入る
// code_execution のパーツが会話に混ざる。それを切る allowed_callers を SDK は server tool に渡せない
const webSearch = anthropic.tools.webSearch_20250305({ maxUses: 5 });

type WebSearchOutput = InferToolOutput<typeof webSearch>;

// @ai-sdk/anthropic は title が null の結果から鍵ごと省くが、同じ実行の次のステップへ送り返すときの
// 検証は鍵を要るので、null で補う
const webSearchModelOutput = ({
  output,
}: {
  output: WebSearchOutput;
}): { type: 'json'; value: WebSearchOutput } => ({
  type: 'json',
  value: output.map(({ type, url, title, pageAge, encryptedContent }) => ({
    type,
    url,
    title: title ?? null,
    pageAge,
    encryptedContent,
  })),
});

// url_sources は @ai-sdk/anthropic が渡せないので、provider の fetch で足す（shared/claude/claude-provider.ts）
export const webTools = {
  web_search: { ...webSearch, toModelOutput: webSearchModelOutput },
  web_fetch: anthropic.tools.webFetch_20250910({
    maxUses: 3,
    // 続きを読む引数が無いので、大きな文書のページも切られずに収まる値にする
    maxContentTokens: 30_000,
  }),
};
