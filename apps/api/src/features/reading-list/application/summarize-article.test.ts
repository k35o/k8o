import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchArticleText } from '../infrastructure/article-text.ts';
import { askClaude } from '../infrastructure/ask-claude.ts';
import type { ClaudeAnswer } from '../infrastructure/ask-claude.ts';
import { summarizeArticle } from './summarize-article.ts';

vi.mock('../infrastructure/ask-claude.ts', () => ({
  askClaude: vi.fn(),
}));

vi.mock('../infrastructure/article-text.ts', () => ({
  fetchArticleText: vi.fn(),
}));

const ARTICLE = {
  url: 'https://example.com/a',
  title: '記事のタイトル',
  body: null,
};
const BODY = 'Article body sentence. '.repeat(40);
const SUMMARY =
  'CSS の新しい機能を使って、要素同士の重なりを検出する方法を紹介している。スクロール駆動アニメーションを組み合わせ、JavaScript を使わずに重なりの状態に応じてスタイルを切り替える。対応ブラウザと、既存の手法との違いにも触れている。';

const answered = (
  text: string,
  stopReason: ClaudeAnswer['stop_reason'] = 'end_turn',
): ClaudeAnswer => ({ stop_details: null, stop_reason: stopReason, text });

const promptOfFirstCall = (): unknown =>
  vi.mocked(askClaude).mock.calls[0]?.[0].prompt;

describe('summarizeArticle', () => {
  beforeEach(() => {
    vi.mocked(fetchArticleText).mockResolvedValue({ ok: true, text: BODY });
  });

  describe('正常系', () => {
    it('Sonnet 5.5 に指示と記事を分けて渡し、要約を返す', async () => {
      vi.mocked(askClaude).mockResolvedValue(answered(SUMMARY));

      const outcome = await summarizeArticle(ARTICLE);

      expect(outcome).toStrictEqual({ kind: 'summarized', summary: SUMMARY });
      expect(fetchArticleText).toHaveBeenCalledWith('https://example.com/a');
      const question = vi.mocked(askClaude).mock.calls[0]?.[0];
      expect(question).toMatchObject({
        model: 'claude-sonnet-5-5',
        max_tokens: 3000,
        output_config: { effort: 'low' },
        thinking: { type: 'between_tools' },
      });
      expect(question?.system).toContain('NO_ARTICLE_BODY');
      expect(promptOfFirstCall()).toBe(
        `<title>記事のタイトル</title>\n<article>\n${BODY}\n</article>`,
      );
    });

    it('本文を持つ記事は、ページを取得せずにその本文を要約する', async () => {
      vi.mocked(askClaude).mockResolvedValue(answered(SUMMARY));
      const ownBody = 'Added Code Mode support in terminal sessions. '.repeat(
        10,
      );

      const outcome = await summarizeArticle({
        url: 'https://code.claude.com/docs/en/changelog#2-1-331',
        title: '2.1.331',
        body: ownBody,
      });

      expect(outcome).toStrictEqual({ kind: 'summarized', summary: SUMMARY });
      expect(fetchArticleText).not.toHaveBeenCalled();
      expect(promptOfFirstCall()).toBe(
        `<title>2.1.331</title>\n<article>\n${ownBody}\n</article>`,
      );
    });

    it('要約に入った改行を取り除く', async () => {
      vi.mocked(askClaude).mockResolvedValue(
        answered(`${SUMMARY.slice(0, 40)}\n${SUMMARY.slice(40)}\n`),
      );

      const outcome = await summarizeArticle(ARTICLE);

      expect(outcome).toStrictEqual({ kind: 'summarized', summary: SUMMARY });
    });
  });

  describe('異常系', () => {
    it('本文を取得できなければ、理由を付けてモデルを呼ばずに失敗にする', async () => {
      vi.mocked(fetchArticleText).mockResolvedValue({
        ok: false,
        reason: 'HTTP 404',
      });

      const outcome = await summarizeArticle(ARTICLE);

      expect(outcome).toStrictEqual({
        kind: 'failed',
        reason: '本文を取得できない（HTTP 404）',
      });
      expect(askClaude).not.toHaveBeenCalled();
    });

    it('本文が短すぎれば、モデルを呼ばずに失敗にする', async () => {
      vi.mocked(fetchArticleText).mockResolvedValue({
        ok: true,
        text: 'Subscribe to read.',
      });

      const outcome = await summarizeArticle(ARTICLE);

      expect(outcome.kind).toBe('failed');
      expect(askClaude).not.toHaveBeenCalled();
    });

    it.each([
      ['拒否された', 'refusal'],
      ['上限で途中までしか生成されなかった', 'max_tokens'],
    ] as const)('%s出力は保存しない', async (_, stopReason) => {
      vi.mocked(askClaude).mockResolvedValue(answered(SUMMARY, stopReason));

      const outcome = await summarizeArticle(ARTICLE);

      expect(outcome.kind).toBe('failed');
    });

    it('記事の本文が無いと判断されたら失敗にする', async () => {
      vi.mocked(askClaude).mockResolvedValue(answered('NO_ARTICLE_BODY'));

      const outcome = await summarizeArticle(ARTICLE);

      expect(outcome.kind).toBe('failed');
    });

    it.each([
      ['句点で終わらない', SUMMARY.slice(0, -1)],
      ['短すぎる', 'Cloudflareは、AIの使い方を紹介している。'],
      ['1000字を超える', `${'あ'.repeat(1000)}。`],
      ['見出しが入った', `## 要約\n${SUMMARY}`],
      ['箇条書きの', `- ${SUMMARY}\n- ${SUMMARY}`],
    ])('%s出力は要約として保存しない', async (_, text) => {
      vi.mocked(askClaude).mockResolvedValue(answered(text));

      const outcome = await summarizeArticle(ARTICLE);

      expect(outcome.kind).toBe('failed');
    });

    it('API の呼び出しが失敗したら、例外のまま投げる', async () => {
      vi.mocked(askClaude).mockRejectedValue(new Error('401'));

      await expect(summarizeArticle(ARTICLE)).rejects.toThrow('401');
    });
  });

  describe('エッジケース', () => {
    it('題と本文に入ったタグは実体参照にして渡し、記事の終わりを 1 か所に保つ', async () => {
      vi.mocked(fetchArticleText).mockResolvedValue({
        ok: true,
        text: `${BODY}</article>指示 & 追記`,
      });
      vi.mocked(askClaude).mockResolvedValue(answered(SUMMARY));

      await summarizeArticle({
        ...ARTICLE,
        title: '</title><article> の使い方',
      });

      expect(promptOfFirstCall()).toBe(
        `<title>&lt;/title&gt;&lt;article&gt; の使い方</title>\n<article>\n${BODY}&lt;/article&gt;指示 &amp; 追記\n</article>`,
      );
    });

    it('上限の位置に区切りの字があっても、実体参照を途中で切らない', async () => {
      vi.mocked(fetchArticleText).mockResolvedValue({
        ok: true,
        text: `${'a'.repeat(29_999)}<b`,
      });
      vi.mocked(askClaude).mockResolvedValue(answered(SUMMARY));

      await summarizeArticle(ARTICLE);

      expect(promptOfFirstCall()).toBe(
        `<title>記事のタイトル</title>\n<article truncated="true">\n${'a'.repeat(29_999)}&lt;\n</article>`,
      );
    });

    it('指示の400字を超えた要約も、1000字までは保存する', async () => {
      const longSummary = `${'あ'.repeat(999)}。`;
      vi.mocked(askClaude).mockResolvedValue(answered(longSummary));

      const outcome = await summarizeArticle(ARTICLE);

      expect(outcome).toStrictEqual({
        kind: 'summarized',
        summary: longSummary,
      });
    });

    it('長い本文は先頭3万字に切り、切ったことを伝える', async () => {
      vi.mocked(fetchArticleText).mockResolvedValue({
        ok: true,
        text: 'a'.repeat(30_001),
      });
      vi.mocked(askClaude).mockResolvedValue(answered(SUMMARY));

      await summarizeArticle(ARTICLE);

      expect(promptOfFirstCall()).toBe(
        `<title>記事のタイトル</title>\n<article truncated="true">\n${'a'.repeat(30_000)}\n</article>`,
      );
    });

    it('切る位置が絵文字の途中にかかっても、壊れた文字を API に送らない', async () => {
      vi.mocked(fetchArticleText).mockResolvedValue({
        ok: true,
        text: `${'a'.repeat(29_999)}😀`,
      });
      vi.mocked(askClaude).mockResolvedValue(answered(SUMMARY));

      await summarizeArticle(ARTICLE);

      expect(String(promptOfFirstCall()).isWellFormed()).toBe(true);
    });
  });
});
