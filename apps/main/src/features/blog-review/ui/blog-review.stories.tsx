import { HttpResponse, http } from 'msw/http';
import type { HttpHandler } from 'msw/http';
import type { FC, ReactElement } from 'react';
import { expect, fn, screen, spyOn, waitFor } from 'storybook/test';

import {
  parseReview,
  REVIEW_API_PATH,
} from '@/features/blog-review/interface/review';
import type {
  Review,
  ReviewThread,
} from '@/features/blog-review/interface/review';
import { WritingModeContent } from '@/features/blog/ui/blog-layout/writing-mode/writing-mode-content';
import { WritingModeProvider } from '@/features/blog/ui/blog-layout/writing-mode/writing-mode-context';
import { WritingModeSwitcher } from '@/features/blog/ui/blog-layout/writing-mode/writing-mode-switcher';

import preview from '../../../../.storybook/preview';
import { BlogReview } from './blog-review';

const SENTENCE = 'レビュワーは本文の文を選んでコメントを残すための道具です。';
const NEXT_SENTENCE =
  '残したコメントは、Claude Code がまとめて記事に反映します。';
const SHOWN_TAB = 'html のコード';
const HIDDEN_TAB = 'css のコード';
const COMMENT = 'デモの文言を変えたい';

const meta = preview.meta({
  component: BlogReview,
  args: {
    slug: 'sample',
    // MDX は本文のブロックのあいだに改行の文字を置く
    children: (
      <>
        {'\n'}
        <h2>はじめに</h2>
        {'\n'}
        <p>{SENTENCE}</p>
        {'\n'}
        <p>{NEXT_SENTENCE}</p>
        {'\n'}
      </>
    ),
  },
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(`${REVIEW_API_PATH}/:slug`, () =>
        HttpResponse.json({ threads: [] }),
      ),
    );
  },
});

const copyFrom = (element: Element): { copied: string; canceled: boolean } => {
  const clipboardData = new DataTransfer();
  const canceled = !element.dispatchEvent(
    new ClipboardEvent('copy', {
      bubbles: true,
      cancelable: true,
      clipboardData,
    }),
  );
  return { copied: clipboardData.getData('text/plain'), canceled };
};

// 正常系: 読み込み終えると、レビューを始めるボタンを出す
export const Idle = meta.story({
  play: async () => {
    await expect(
      await screen.findByRole('button', { name: 'レビュー' }),
    ).toBeVisible();
  },
});

// 正常系: 文を選ぶと下書きの入力欄へフォーカスを移し、入力欄で何も選ばずにコピーすると選んだ文を渡す
export const CopySelectedText = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: 'レビュー' }),
    );
    await userEvent.pointer([
      { keys: '[MouseLeft>]', target: canvas.getByText(SENTENCE), offset: 0 },
      { offset: 5 },
      { keys: '[/MouseLeft]' },
    ]);

    const input = await screen.findByRole('textbox', { name: 'コメント' });
    await expect(input).toHaveFocus();
    await expect(copyFrom(input)).toEqual({
      copied: 'レビュワー',
      canceled: true,
    });
  },
});

// 正常系: 段落の先頭から選んでも、入力欄はその段落のすぐ下に出す
export const SelectFromParagraphStart = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: 'レビュー' }),
    );
    const paragraph = canvas.getByText(NEXT_SENTENCE);
    await userEvent.pointer([
      { keys: '[MouseLeft>]', target: paragraph, offset: 0 },
      { offset: 5 },
      { keys: '[/MouseLeft]' },
    ]);

    const card = await screen.findByRole('region', { name: '新しいコメント' });
    await expect(
      card.getBoundingClientRect().top -
        paragraph.getBoundingClientRect().bottom,
    ).toBe(8);
  },
});

// 正常系: 文を選んで本文の外で離しても、下書きを開く
export const ReleaseOutsideArticle = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: 'レビュー' }),
    );
    const paragraph = canvas.getByText(NEXT_SENTENCE);
    document.getSelection()?.setBaseAndExtent(paragraph, 0, paragraph, 1);
    // 押した所と離した所が違う要素だと、click はその2つを包む要素に届く
    canvasElement.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true }),
    );

    await expect(
      await screen.findByRole('textbox', { name: 'コメント' }),
    ).toHaveFocus();
  },
});

// 正常系: 書きかけのコメントがあるあいだに本文の文を選ぶと、下書きを残し、選んだ文をコピーできるよう選択も残す
export const KeepUnsentDraft = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: 'レビュー' }),
    );
    await userEvent.pointer([
      { keys: '[MouseLeft>]', target: canvas.getByText(SENTENCE), offset: 0 },
      { offset: 5 },
      { keys: '[/MouseLeft]' },
    ]);
    await screen.findByRole('textbox', { name: 'コメント' });
    await userEvent.keyboard('言い換えたい');
    await userEvent.pointer([
      {
        keys: '[MouseLeft>]',
        target: canvas.getByText(NEXT_SENTENCE),
        offset: 0,
      },
      { offset: 4 },
      { keys: '[/MouseLeft]' },
    ]);

    await expect(screen.getByRole('textbox', { name: 'コメント' })).toHaveValue(
      '言い換えたい',
    );
    await expect(document.getSelection()?.toString()).toBe('残したコ');
  },
});

// 正常系: 変換を取り消す Esc では書きかけのコメントを閉じず、続けて書ける
export const KeepDraftOnCompositionEscape = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: 'レビュー' }),
    );
    await userEvent.click(canvas.getByText(SENTENCE));
    const input = await screen.findByRole('textbox', { name: 'コメント' });
    await userEvent.keyboard('言い換えたい');
    input.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        isComposing: true,
      }),
    );
    await userEvent.keyboard('と思う');

    await expect(screen.getByRole('textbox', { name: 'コメント' })).toHaveValue(
      '言い換えたいと思う',
    );
  },
});

// 正常系: 入力欄で文字を選んでいれば、その文字のコピーはブラウザに任せる
export const CopyInputSelection = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: 'レビュー' }),
    );
    await userEvent.pointer([
      { keys: '[MouseLeft>]', target: canvas.getByText(SENTENCE), offset: 0 },
      { offset: 5 },
      { keys: '[/MouseLeft]' },
    ]);
    const input = await screen.findByRole('textbox', { name: 'コメント' });
    await userEvent.keyboard('言い換えたい');
    await userEvent.pointer([
      { keys: '[MouseLeft>]', target: input, offset: 0 },
      { offset: 3 },
      { keys: '[/MouseLeft]' },
    ]);

    await expect(copyFrom(input)).toEqual({ copied: '', canceled: false });
  },
});

// 正常系: 文を選ばずに部品を押して開いた下書きでは、コピーはブラウザに任せる
export const CopyInBlockDraft = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: 'レビュー' }),
    );
    await userEvent.click(canvas.getByRole('heading', { name: 'はじめに' }));

    const input = await screen.findByRole('textbox', { name: 'コメント' });
    await expect(input).toHaveFocus();
    await expect(copyFrom(input)).toEqual({ copied: '', canceled: false });
  },
});

// 正常系: タブのように中の見え方が変わる部品でも、切り替えたあとで残したコメントを開く
export const ReopenBlockCommentAfterSwitch = meta.story({
  parameters: { vrt: { skip: true } },
  args: {
    children: (
      <>
        {'\n'}
        <h2>はじめに</h2>
        {'\n'}
        <div>
          <p>{SHOWN_TAB}</p>
          <p hidden>{HIDDEN_TAB}</p>
        </div>
        {'\n'}
      </>
    ),
  },
  beforeEach: ({ msw }) => {
    let review: Review = { threads: [] };
    msw.use(
      http.get(`${REVIEW_API_PATH}/:slug`, () => HttpResponse.json(review)),
      http.post(`${REVIEW_API_PATH}/:slug/threads`, async ({ request }) => {
        const body: unknown = await request.json();
        review = parseReview({
          threads: [
            {
              id: 'thread-1',
              target:
                typeof body === 'object' && body !== null && 'target' in body
                  ? body.target
                  : null,
              status: 'open',
              messages: [
                {
                  author: 'owner',
                  text: COMMENT,
                  createdAt: '2026-12-16T00:00:00.000Z',
                },
              ],
            },
          ],
        });
        return HttpResponse.json(review);
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: 'レビュー' }),
    );
    await userEvent.click(canvas.getByText(SHOWN_TAB));
    await userEvent.keyboard(`${COMMENT}{Enter}`);
    await screen.findByText('反映待ち 1');
    await userEvent.click(screen.getByRole('button', { name: '終える' }));
    canvas.getByText(SHOWN_TAB).toggleAttribute('hidden', true);
    canvas.getByText(HIDDEN_TAB).toggleAttribute('hidden', false);

    await userEvent.click(screen.getByRole('button', { name: /^レビュー/u }));
    await userEvent.click(canvas.getByText(HIDDEN_TAB));
    await expect(
      await screen.findByRole('region', { name: 'コメント' }),
    ).toHaveTextContent(COMMENT);
  },
});

const LONG_PARAGRAPH = '横にスクロールするための長い段落。'.repeat(200);

const inVerticalWriting = (Story: FC): ReactElement => (
  <WritingModeProvider>
    <WritingModeSwitcher />
    <WritingModeContent>
      <Story />
    </WritingModeContent>
  </WritingModeProvider>
);

// 正常系: 縦書きでは、入力欄を選んだ段落の左に出し、本文を横にスクロールしても段落の左に付いていく
export const VerticalWriting = meta.story({
  parameters: { vrt: { skip: true } },
  decorators: [inVerticalWriting],
  args: {
    children: (
      <>
        {'\n'}
        <p>{SENTENCE}</p>
        {'\n'}
        <p>{LONG_PARAGRAPH}</p>
        {'\n'}
      </>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '縦書きで読む' }));
    await userEvent.click(
      await screen.findByRole('button', { name: 'レビュー' }),
    );
    const paragraph = canvas.getByText(SENTENCE);
    await userEvent.pointer([
      { keys: '[MouseLeft>]', target: paragraph, offset: 0 },
      { offset: 5 },
      { keys: '[/MouseLeft]' },
    ]);
    const card = await screen.findByRole('region', { name: '新しいコメント' });

    await expect(
      paragraph.getBoundingClientRect().left -
        card.getBoundingClientRect().right,
    ).toBe(8);

    const region = canvas.getByRole('region', { name: '縦書き本文' });
    region.scrollBy({ left: -100 });
    await expect(region.scrollLeft).toBe(-100);
    await waitFor(async () => {
      await expect(
        paragraph.getBoundingClientRect().left -
          card.getBoundingClientRect().right,
      ).toBe(8);
    });
  },
});

// 正常系: 縦書きで左の端の段落を選んでも、入力欄が見えるところまで本文を送る
export const VerticalWritingAtLeftEnd = meta.story({
  parameters: { vrt: { skip: true } },
  decorators: [inVerticalWriting],
  args: {
    children: (
      <>
        {'\n'}
        <p>{LONG_PARAGRAPH}</p>
        {'\n'}
        <p>{SENTENCE}</p>
        {'\n'}
      </>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '縦書きで読む' }));
    await userEvent.click(
      await screen.findByRole('button', { name: 'レビュー' }),
    );
    const region = canvas.getByRole('region', { name: '縦書き本文' });
    region.scrollLeft = region.clientWidth - region.scrollWidth;
    const paragraph = canvas.getByText(SENTENCE);
    await userEvent.pointer([
      { keys: '[MouseLeft>]', target: paragraph, offset: 0 },
      { offset: 5 },
      { keys: '[/MouseLeft]' },
    ]);
    const card = await screen.findByRole('region', { name: '新しいコメント' });

    await expect(card.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      region.getBoundingClientRect().left,
    );
    await expect(
      paragraph.getBoundingClientRect().left -
        card.getBoundingClientRect().right,
    ).toBe(8);
  },
});

const CHANGED_PARAGRAPH = (
  <p>
    外側のクリックで閉じたいときは、<code>click</code>
    イベントを調べて書きます。
  </p>
);

const ANSWERED_THREAD: ReviewThread = {
  id: 'thread-answered',
  target: {
    kind: 'text',
    context: 'prose',
    quote: '閉じるダイアログは',
    prefix: '外側のクリックで',
    suffix: '、clickイベントを調べて書きます。',
    heading: 'はじめに',
  },
  status: 'answered',
  messages: [
    {
      author: 'owner',
      text: '主語を短くしたい',
      createdAt: '2026-12-16T00:00:00.000Z',
    },
    {
      author: 'claude',
      text: '主語を「閉じたいときは」に縮めました。',
      createdAt: '2026-12-16T00:01:00.000Z',
      changes: [
        {
          before:
            '外側のクリックで閉じるダイアログは、`click`イベントを調べて書きます。',
          after:
            '外側のクリックで閉じたいときは、`click`イベントを調べて書きます。',
        },
      ],
    },
  ],
};

const OPEN_THREAD: ReviewThread = {
  id: 'thread-open',
  target: {
    kind: 'text',
    context: 'prose',
    quote: 'Claude Code',
    prefix: '残したコメントは、',
    suffix: 'がまとめて記事に反映します。',
    heading: 'はじめに',
  },
  status: 'open',
  messages: [
    {
      author: 'owner',
      text: '道具の名前を本文で先に出したい',
      createdAt: '2026-12-16T00:02:00.000Z',
    },
  ],
};

const confirmRequest = fn();

// 光らせた文に当たったかは押した位置で見るので、座標を 0 のまま送る userEvent.click ではなく、真ん中を押す
const centerOf = (element: Element): { clientX: number; clientY: number } => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { clientX: left + width / 2, clientY: top + height / 2 };
};

const answeredArticle = {
  children: (
    <>
      {'\n'}
      <h2>はじめに</h2>
      {'\n'}
      {CHANGED_PARAGRAPH}
      {'\n'}
      <p>{NEXT_SENTENCE}</p>
      {'\n'}
    </>
  ),
};

// 確認済みにした反映済みのスレッドを消して返す、dev の口の代わり
const reviewApiWith = (threads: ReviewThread[]): HttpHandler[] => {
  let review: Review = { threads };
  confirmRequest.mockClear();
  return [
    http.get(`${REVIEW_API_PATH}/:slug`, () => HttpResponse.json(review)),
    http.post(`${REVIEW_API_PATH}/:slug/confirm`, async ({ request }) => {
      const body: unknown = await request.json();
      confirmRequest(body);
      const ids: unknown[] =
        typeof body === 'object' &&
        body !== null &&
        'threadIds' in body &&
        Array.isArray(body.threadIds)
          ? body.threadIds
          : [];
      review = {
        threads: review.threads.filter(
          ({ id, status }) => status !== 'answered' || !ids.includes(id),
        ),
      };
      return HttpResponse.json(review);
    }),
  ];
};

// 正常系: 反映済みのスレッドは直したあとの文を光らせ、押すとその文の下に、直した所を語の単位で示す
export const ShowChangesOfAnswered = meta.story({
  parameters: { vrt: { skip: true } },
  args: answeredArticle,
  beforeEach: ({ msw }) => {
    msw.use(...reviewApiWith([ANSWERED_THREAD]));
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: /^レビュー/u }),
    );
    await waitFor(async () => {
      await expect(CSS.highlights.get('blog-review-changed')?.size).toBe(1);
    });
    await userEvent.pointer({
      keys: '[MouseLeft]',
      target: canvas.getByText('click'),
      coords: centerOf(canvas.getByText('click')),
    });

    const card = await screen.findByRole('region', { name: 'コメント' });
    await expect(card).not.toHaveAttribute('data-lost');
    await expect(
      card.getBoundingClientRect().top -
        canvas.getByText(/閉じたいときは/u).getBoundingClientRect().bottom,
    ).toBe(8);
    await expect(screen.getByRole('deletion')).toHaveTextContent(
      '閉じるダイアログ',
    );
    await expect(screen.getByRole('insertion')).toHaveTextContent(
      '閉じたいとき',
    );
  },
});

const SHORT_QUOTE_HEADING = '理解が追いつかない部分は型とCIに任せる';
const REVISED_SENTENCE =
  '規約に反する書き方は、私が気づかなくても検査で落ちます。';

const SHORT_QUOTE_THREAD: ReviewThread = {
  id: 'thread-short-quote',
  target: {
    kind: 'text',
    context: 'prose',
    quote: '前',
    prefix: '規約に反する書き方は、私が気づかなくても',
    suffix: 'の章の検査で落ちます。\n',
    heading: SHORT_QUOTE_HEADING,
  },
  status: 'answered',
  messages: [
    {
      author: 'owner',
      text: '前の章って不要かな',
      createdAt: '2026-12-16T00:00:00.000Z',
    },
    {
      author: 'claude',
      text: '「前の章の」を消しました。',
      createdAt: '2026-12-16T00:01:00.000Z',
      changes: [
        {
          before:
            '規約に反する書き方は、私が気づかなくても前の章の検査で落ちます。',
          after: REVISED_SENTENCE,
        },
      ],
    },
  ],
};

const shortQuoteArticle = (
  lastSentence: string,
): { children: ReactElement } => ({
  children: (
    <>
      {'\n'}
      <h2>ライブラリ群にした理由</h2>
      {'\n'}
      <p>単体で使えるライブラリを1つの名前のもとにまとめます。</p>
      {'\n'}
      <h2>{SHORT_QUOTE_HEADING}</h2>
      {'\n'}
      <p>{lastSentence}</p>
      {'\n'}
    </>
  ),
});

// 正常系: 選んだ文字が短くても、元の場所が直されたら、ほかの段落にある同じ文字ではなく直したあとの文の下に出す
export const ShowShortQuoteAtChangedSentence = meta.story({
  parameters: { vrt: { skip: true } },
  args: shortQuoteArticle(REVISED_SENTENCE),
  beforeEach: ({ msw }) => {
    msw.use(...reviewApiWith([SHORT_QUOTE_THREAD]));
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: /^レビュー/u }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: '次のコメント' }),
    );

    const card = await screen.findByRole('region', { name: 'コメント' });
    await expect(card).not.toHaveAttribute('data-lost');
    await expect(
      card.getBoundingClientRect().top -
        canvas.getByText(REVISED_SENTENCE).getBoundingClientRect().bottom,
    ).toBe(8);
  },
});

// 異常系: 元の場所も直したあとの文も無ければ、ほかの段落にある同じ文字ではなく、見出しの下に見失った印を付けて出す
export const ShowLostShortQuoteAtHeading = meta.story({
  parameters: { vrt: { skip: true } },
  args: shortQuoteArticle('規約に反する書き方は検査で落ちます。'),
  beforeEach: ({ msw }) => {
    msw.use(...reviewApiWith([SHORT_QUOTE_THREAD]));
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: /^レビュー/u }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: '次のコメント' }),
    );

    const card = await screen.findByRole('region', { name: 'コメント' });
    await expect(card).toHaveAttribute('data-lost');
    await expect(
      card.getBoundingClientRect().top -
        canvas
          .getByRole('heading', { name: SHORT_QUOTE_HEADING })
          .getBoundingClientRect().bottom,
    ).toBe(8);
  },
});

// 正常系: カードで確認済みにすると、スレッドを消してカードを閉じる
export const ConfirmAnswered = meta.story({
  parameters: { vrt: { skip: true } },
  args: answeredArticle,
  beforeEach: ({ msw }) => {
    msw.use(...reviewApiWith([ANSWERED_THREAD]));
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: /^レビュー/u }),
    );
    await screen.findByText('反映済み 1');
    await userEvent.pointer({
      keys: '[MouseLeft]',
      target: canvas.getByText('click'),
      coords: centerOf(canvas.getByText('click')),
    });
    await userEvent.click(
      await screen.findByRole('button', { name: '確認済みにする' }),
    );

    await waitFor(async () => {
      await expect(screen.queryByRole('region', { name: 'コメント' })).toBe(
        null,
      );
    });
    await expect(confirmRequest).toHaveBeenCalledWith({
      threadIds: ['thread-answered'],
    });
    await expect(screen.queryByText('反映済み 1')).toBe(null);
  },
});

// 正常系: バーからは、いま見えている反映済みのスレッドだけをまとめて確認済みにし、反映待ちは残す
export const ConfirmAllAnswered = meta.story({
  parameters: { vrt: { skip: true } },
  args: answeredArticle,
  beforeEach: ({ msw }) => {
    msw.use(...reviewApiWith([ANSWERED_THREAD, OPEN_THREAD]));
  },
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: /^レビュー/u }),
    );
    await userEvent.click(
      await screen.findByRole('button', {
        name: '反映済みをすべて確認済みにする',
      }),
    );

    await waitFor(async () => {
      await expect(screen.queryByText('反映済み 1')).toBe(null);
    });
    await expect(confirmRequest).toHaveBeenCalledWith({
      threadIds: ['thread-answered'],
    });
    await expect(screen.getByText('反映待ち 1')).toBeVisible();
  },
});

// 正常系: 反映待ちがあれば、反映を頼むコマンドをコピーできる
export const CopyApplyCommand = meta.story({
  parameters: { vrt: { skip: true } },
  beforeEach: ({ msw }) => {
    msw.use(...reviewApiWith([OPEN_THREAD]));
  },
  play: async ({ userEvent }) => {
    const copied: string[] = [];
    spyOn(navigator.clipboard, 'write').mockImplementation(async (items) => {
      for (const item of items) {
        copied.push(await (await item.getType('text/plain')).text());
      }
    });
    await userEvent.click(
      await screen.findByRole('button', { name: /^レビュー/u }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: '反映を頼むコマンドをコピー' }),
    );

    await waitFor(async () => {
      await expect(copied).toStrictEqual(['/blog-apply-review sample']);
    });
  },
});
