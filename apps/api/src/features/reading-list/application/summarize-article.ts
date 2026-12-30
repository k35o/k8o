import { fetchArticleText } from '../infrastructure/article-text.ts';
import { writeSummary } from '../infrastructure/summary-writer.ts';
import { MIN_SUMMARY_INPUT_CHARS } from './summary-policy.ts';

const MIN_SUMMARY_CHARS = 100;
// 指示は200〜400字だが、API 名や設定名の多い変更履歴では、指示に沿った要約でも 800 字
// 近くになる。それを大きく超える出力は、指示から外れた生成か、本文に仕込まれた指示に
// 従った可能性が高い
const MAX_SUMMARY_CHARS = 1000;

const MARKDOWN = /^\s*(?:#|[-*・]\s|\d+\.\s)|\*\*/mu;

export type SummaryOutcome =
  | { kind: 'summarized'; summary: string }
  | { kind: 'failed'; reason: string };

const failed = (reason: string): SummaryOutcome => ({ kind: 'failed', reason });

const normalizeSummary = (draft: string): SummaryOutcome => {
  if (MARKDOWN.test(draft)) {
    return failed('見出しや箇条書きが入っている');
  }

  const summary = draft.replaceAll(/\s*\n\s*/gu, '').trim();
  if (
    summary.length < MIN_SUMMARY_CHARS ||
    summary.length > MAX_SUMMARY_CHARS ||
    !summary.endsWith('。')
  ) {
    return failed(`要約の形になっていない（${summary.length}字）`);
  }
  return { kind: 'summarized', summary };
};

// 記事ごとの失敗（本文が無い・拒否された・途中で切れた）は failed で返し、試行を
// 消費させる。API の呼び出しが失敗したとき（鍵の不備・支出上限・障害・時間切れ）は
// 例外のまま投げ、呼び出し側でこの回の要約をやめさせる
export async function summarizeArticle(article: {
  url: string;
  title: string;
  body: string | null;
}): Promise<SummaryOutcome> {
  const fetched =
    article.body === null
      ? await fetchArticleText(article.url)
      : ({ ok: true, text: article.body } as const);
  if (!fetched.ok) {
    return failed(`本文を取得できない（${fetched.reason}）`);
  }
  if (fetched.text.length < MIN_SUMMARY_INPUT_CHARS) {
    return failed(`本文が短すぎる（${fetched.text.length}字）`);
  }

  const outcome = await writeSummary({
    title: article.title,
    text: fetched.text,
  });
  return outcome.kind === 'written'
    ? normalizeSummary(outcome.summary)
    : outcome;
}
