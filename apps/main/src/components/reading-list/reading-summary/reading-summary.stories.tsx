import { HttpResponse, http } from 'msw/http';
import { expect, fn, waitFor } from 'storybook/test';

import preview from '../../../../.storybook/preview';
import { ReadingSummary } from './reading-summary';
import { resetReadingSummaries } from './reading-summary-source';

const SUMMARIES_URL = 'https://api.k8o.me/public/reading-list/summaries';

const summaries = [
  { id: 1, summary: 'TanStack Routerの使い方を紹介します。' },
  { id: 2, summary: '2026年に Baseline に入った機能をまとめた記事。' },
];

const requested = fn();

const meta = preview.meta({
  component: ReadingSummary,
  args: { articleId: 1 },
  beforeEach: () => {
    requested.mockClear();
    resetReadingSummaries();
  },
});

// 正常系: 記事がいくつあっても、要約は 1 回の要求でまとめて読む
export const Loaded = meta.story({
  render: () => (
    <>
      <ReadingSummary articleId={1} />
      <ReadingSummary articleId={2} />
    </>
  ),
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(SUMMARIES_URL, () => {
        requested();
        return HttpResponse.json({ summaries });
      }),
    );
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText('TanStack Routerの使い方を紹介します。'),
    ).toBeVisible();
    await expect(
      canvas.getByText('2026年に Baseline に入った機能をまとめた記事。'),
    ).toBeVisible();
    await expect(requested).toHaveBeenCalledOnce();
  },
});

// 正常系: 長い要約は 3 行で切る
export const ClampsLongSummary = meta.story({
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(SUMMARIES_URL, () =>
        HttpResponse.json({
          summaries: [
            { id: 1, summary: '話しながら同時に聞き取れるモデル。'.repeat(40) },
          ],
        }),
      ),
    );
  },
  play: async ({ canvas }) => {
    const summary = await canvas.findByText(/話しながら同時に聞き取れる/u);
    await expect(summary.scrollHeight).toBeGreaterThan(summary.clientHeight);
  },
});

// 正常系: 届くまでは骨組みを置く
export const Loading = meta.story({
  beforeEach: ({ msw }) => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    msw.use(
      http.get(SUMMARIES_URL, async () => {
        requested();
        await promise;
        return HttpResponse.json({ summaries });
      }),
    );
    return () => {
      resolve(undefined);
    };
  },
  play: async ({ canvas }) => {
    await waitFor(async () => {
      await expect(requested).toHaveBeenCalledOnce();
    });
    await expect(canvas.queryByText(/TanStack Router/u)).toBeNull();
  },
});

// 正常系: 要約の無い記事は、届いたら骨組みを消す
export const WithoutSummary = meta.story({
  args: { articleId: 3 },
  parameters: { vrt: { skip: true } },
  render: (args) => (
    <article>
      <ReadingSummary {...args} />
    </article>
  ),
  beforeEach: ({ msw }) => {
    msw.use(http.get(SUMMARIES_URL, () => HttpResponse.json({ summaries })));
  },
  play: async ({ canvas }) => {
    await waitFor(async () => {
      await expect(canvas.getByRole('article')).toBeEmptyDOMElement();
    });
  },
});

// 異常系: 読めなければ骨組みを消し、何も出さない
export const Failed = meta.story({
  parameters: { vrt: { skip: true } },
  render: (args) => (
    <article>
      <ReadingSummary {...args} />
    </article>
  ),
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(SUMMARIES_URL, () => new HttpResponse(null, { status: 500 })),
    );
  },
  play: async ({ canvas }) => {
    await waitFor(async () => {
      await expect(canvas.getByRole('article')).toBeEmptyDOMElement();
    });
  },
});
