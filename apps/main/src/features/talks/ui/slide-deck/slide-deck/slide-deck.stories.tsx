import { Router, defineRoutes } from '@k8ordo/router';
import { lazy, useState } from 'react';
import type { FC, ReactNode } from 'react';
import { expect, spyOn, userEvent, waitFor, within } from 'storybook/test';

import { GlobalLayout } from '@/components/site/global-layout/global-layout';

import preview from '../../../../../../.storybook/preview';
import { mountStoryUrl } from '../../../../../../.storybook/url-state-story';
import { PdfPage } from '../../pdf-page/pdf-page';
import type { Slide } from './slide';
import { SlideDeck } from './slide-deck';

import styles from './slide-deck.stories.module.css';

const NOTE = 'これは2枚目のノート。発表者モードでのみ表示される。';

const slideOf = ({
  tag,
  heading,
  color,
  notes = '',
}: {
  tag: 'h1' | 'h2';
  heading: string;
  color: string;
  notes?: string;
}): Slide => {
  const image = `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='1920' height='1080'><rect width='1920' height='1080' fill='${color}'/><rect x='192' y='432' width='1152' height='108' fill='white'/></svg>`,
  )}`;
  return {
    content: (
      <PdfPage
        blocks={[
          {
            tag,
            lines: [
              { text: heading, left: 0.1, top: 0.4, width: 0.6, height: 0.1 },
            ],
          },
        ]}
        height={1080}
        label={heading}
        links={[]}
        src={image}
        srcSet={`${image} 1920w`}
        width={1920}
      />
    ),
    notes,
  };
};

const meta = preview.meta({
  title: 'app/talks/slide-deck/slide-deck',
  component: SlideDeck,
  args: {
    slug: 'sample-deck',
    title: 'サンプルスライド',
    slides: [
      slideOf({ tag: 'h1', heading: 'k8o のスライド機能', color: 'teal' }),
      slideOf({
        tag: 'h2',
        heading: 'スライド機能のご紹介',
        color: 'navy',
        notes: NOTE,
      }),
      slideOf({ tag: 'h2', heading: 'まとめ', color: 'purple' }),
    ],
  },
  beforeEach: mountStoryUrl,
});

const counterOf = (canvasElement: HTMLElement): Element | undefined =>
  [...canvasElement.querySelectorAll('header p')].find((element) =>
    /^\d+ \/ \d+$/u.test(element.textContent),
  );

const CHANNEL = 'slides:sample-deck';
const MARK = 'mark';

const viewerLockOf = (session: string): string =>
  `slides-viewer:sample-deck:${session}`;

// 何も届かないことは待っても分からない。同じ文書の BroadcastChannel は送った順に届けるので、
// act のあとに別のチャンネルから送った印が届けば、act の中でデッキが送ったものも届いている
const sentDuring = async (act: () => Promise<void>): Promise<unknown[]> => {
  const listener = new BroadcastChannel(CHANNEL);
  const marker = new BroadcastChannel(CHANNEL);
  const received: unknown[] = [];
  const marked = new Promise<void>((resolve) => {
    listener.addEventListener('message', ({ data }: MessageEvent<unknown>) => {
      if (data === MARK) resolve();
      else received.push(data);
    });
  });
  await act();
  marker.postMessage(MARK);
  await marked;
  listener.close();
  marker.close();
  return received;
};

// 同じ文書の BroadcastChannel は作った順に届けるので、デッキより後に作った probe に届けば、
// デッキも受け終えている
const sendToDeck = async (message: unknown): Promise<void> => {
  const sender = new BroadcastChannel(CHANNEL);
  const probe = new BroadcastChannel(CHANNEL);
  const delivered = new Promise<void>((resolve) => {
    probe.addEventListener(
      'message',
      () => {
        resolve();
      },
      { once: true },
    );
  });
  sender.postMessage(message);
  await delivered;
  sender.close();
  probe.close();
};

// 進捗バーはヘッダーの直下にあり、左端からの割合（ratio）と線からの上下のずれ（offset）で押す所を決める
const pressBar = async (
  canvasElement: HTMLElement,
  ratio: number,
  offset = 0,
): Promise<void> => {
  const header = counterOf(canvasElement)?.closest('header');
  if (!header) throw new Error('ヘッダーが無い');
  const { left, width, bottom } = header.getBoundingClientRect();
  const coords = {
    clientX: left + width * ratio,
    clientY: bottom + 1 + offset,
  };
  const target = document.elementFromPoint(coords.clientX, coords.clientY);
  if (target === null) throw new Error('押す所が画面の外にある');
  await userEvent.pointer({ keys: '[MouseLeft]', target, coords });
};

const DECK_PATHNAME = '/talks/sample-deck';

const NEXT_PAGE_PATHNAME = '/next-page';

const NextPage: FC = () => <p>次のページ</p>;

// 着かない移る先。router は移る先の URL を先に書き、着くまでデッキを画面に残す
const Elsewhere = lazy(async () => new Promise<never>(() => undefined));

// router は画面のページを @k8ordo/state に知らせ、移るあいだもデッキは開いたときの URL の値で描かれる。
// Storybook には router が無く state が URL に従うので、移るあいだは <Router> の下でつくる
const UnderRouter: FC<{ children: ReactNode }> = ({ children }) => {
  // oxlint-disable-next-line react/hook-use-state -- 初期化時に一度だけ算出する安定値で setter は不要
  const [routes] = useState(() =>
    defineRoutes({
      [DECK_PATHNAME]: () => children,
      [NEXT_PAGE_PATHNAME]: NextPage,
      '/elsewhere': Elsewhere,
    }),
  );
  return <Router routes={routes} />;
};

const leaveDeck = async (): Promise<void> => {
  const { committed, finished } = navigation.navigate('/elsewhere');
  // 着かないので、Story のあとに URL を戻したときに中断される
  finished?.catch(() => undefined);
  await committed;
};

const leavePresenter = async (canvasElement: HTMLElement): Promise<void> => {
  const canvas = within(canvasElement);
  await canvas.findByRole('region', { name: '現在のスライド' });
  await leaveDeck();
};

const underRouter = {
  // <Router> は表に無い pathname では何も描かないので、デッキの pathname で始める
  beforeEach: () => {
    history.replaceState(
      history.state,
      '',
      `${DECK_PATHNAME}${location.search}${location.hash}`,
    );
  },
  decorators: [
    (Story: FC) => (
      <UnderRouter>
        <Story />
      </UnderRouter>
    ),
  ],
};

const presenterLeaving = {
  ...underRouter,
  parameters: {
    query: 'mode=presenter&session=story-session',
    hash: '#2',
    vrt: { skip: true },
  },
};

export const Viewer = meta.story({
  play: async ({ canvas, canvasElement }) => {
    await expect(
      await canvas.findByRole('heading', {
        level: 1,
        name: 'k8o のスライド機能',
      }),
    ).toBeInTheDocument();
    const entries = navigation.entries().length;

    await userEvent.keyboard('{ArrowRight}');

    await expect(
      await canvas.findByRole('heading', { name: 'スライド機能のご紹介' }),
    ).toBeInTheDocument();
    await expect(location.hash).toBe('#2');
    await expect(counterOf(canvasElement)).toHaveTextContent('2 / 3');
    await expect(canvas.queryByText(NOTE)).not.toBeInTheDocument();
    // ページ送りは履歴を増やさない
    await expect(navigation.entries()).toHaveLength(entries);
  },
});

export const Presenter = meta.story({
  parameters: { query: 'mode=presenter&session=story-session', hash: '#2' },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole('region', { name: '現在のスライド' }),
    ).toHaveTextContent('スライド機能のご紹介');
    await expect(
      canvas.getByRole('region', { name: '次のスライド' }),
    ).toHaveTextContent('まとめ');
    await expect(
      canvas.getByRole('region', { name: '発表者ノート' }),
    ).toHaveTextContent(NOTE);
  },
});

export const SeekByProgressBar = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, canvasElement }) => {
    await canvas.findByRole('heading', {
      level: 1,
      name: 'k8o のスライド機能',
    });
    const entries = navigation.entries().length;

    const sent = await sentDuring(async () => {
      await pressBar(canvasElement, 0.9);
    });

    await expect(
      await canvas.findByRole('heading', { name: 'まとめ' }),
    ).toBeInTheDocument();
    await expect(location.hash).toBe('#3');
    await expect(sent).toEqual([{ type: 'sync', index: 2 }]);
    await expect(navigation.entries()).toHaveLength(entries);
  },
});

export const SeekToThePressedSegment = meta.story({
  parameters: { hash: '#3', vrt: { skip: true } },
  play: async ({ canvas, canvasElement }) => {
    await canvas.findByRole('heading', { name: 'まとめ' });
    const counter = counterOf(canvasElement);

    // 塗りの 1 区間が 1 枚。3 枚なら 1/3 と 2/3 が境
    await pressBar(canvasElement, 0.32);
    await expect(counter).toHaveTextContent('1 / 3');
    await pressBar(canvasElement, 0.35);
    await expect(counter).toHaveTextContent('2 / 3');
    await pressBar(canvasElement, 0.999);
    await expect(counter).toHaveTextContent('3 / 3');
    await pressBar(canvasElement, 0.001);
    await expect(counter).toHaveTextContent('1 / 3');
  },
});

export const SeekAroundTheThinBar = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, canvasElement }) => {
    await canvas.findByRole('heading', {
      level: 1,
      name: 'k8o のスライド機能',
    });
    const counter = counterOf(canvasElement);

    await pressBar(canvasElement, 0.5, -6);
    await expect(counter).toHaveTextContent('2 / 3');
    await pressBar(canvasElement, 0.9, 6);
    await expect(counter).toHaveTextContent('3 / 3');

    // 広げた押せる範囲は、ヘッダーの操作に被らない
    for (const control of [
      canvas.getByRole('link', { name: 'Talks一覧へ戻る' }),
      canvas.getByRole('button', { name: '発表者モード' }),
    ]) {
      const { x, width, bottom } = control.getBoundingClientRect();
      await expect(
        control.contains(document.elementFromPoint(x + width / 2, bottom - 1)),
      ).toBe(true);
    }
  },
});

export const KeysAfterSeek = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, canvasElement }) => {
    await canvas.findByRole('heading', {
      level: 1,
      name: 'k8o のスライド機能',
    });
    const counter = counterOf(canvasElement);

    await pressBar(canvasElement, 0.5);
    await expect(counter).toHaveTextContent('2 / 3');
    await userEvent.keyboard(' ');
    await expect(counter).toHaveTextContent('3 / 3');
    await userEvent.keyboard('{ArrowUp}');
    await expect(counter).toHaveTextContent('2 / 3');
  },
});

export const KeysWithModifiersAreLeftToBrowser = meta.story({
  parameters: { hash: '#2', vrt: { skip: true } },
  play: async ({ canvas, canvasElement }) => {
    await canvas.findByRole('heading', { name: 'スライド機能のご紹介' });

    // ページ内検索・選択の拡大縮小・読み上げソフトと履歴のキー
    for (const init of [
      { key: 'f', metaKey: true },
      { key: 'f', ctrlKey: true },
      { key: 'ArrowRight', shiftKey: true },
      { key: 'ArrowUp', shiftKey: true },
      { key: 'ArrowRight', altKey: true, ctrlKey: true },
      { key: 'ArrowLeft', metaKey: true },
    ]) {
      const event = new KeyboardEvent('keydown', {
        ...init,
        bubbles: true,
        cancelable: true,
      });
      canvasElement.dispatchEvent(event);
      await expect(event.defaultPrevented).toBe(false);
    }
    await expect(counterOf(canvasElement)).toHaveTextContent('2 / 3');
  },
});

const inGlobalLayout = (Story: FC) => (
  <GlobalLayout>
    <Story />
  </GlobalLayout>
);

const LONG_TITLE =
  '画面の幅に収まらない長い題のスライドでも、枚数と操作は画面の中に残る';

const inNarrowScreen = (Story: FC) => (
  <div className={styles.narrow} data-testid="screen">
    <Story />
  </div>
);

const expectInOneLine = async (
  element: Element,
  screen: HTMLElement,
): Promise<void> => {
  const { right, height } = element.getBoundingClientRect();
  await expect(right).toBeLessThanOrEqual(screen.getBoundingClientRect().right);
  await expect(height).toBeLessThanOrEqual(
    Number.parseFloat(getComputedStyle(element).lineHeight) + 1,
  );
};

export const ViewerLongTitleOnNarrowScreen = meta.story({
  args: { title: LONG_TITLE },
  parameters: { vrt: { skip: true } },
  decorators: [inNarrowScreen],
  play: async ({ canvas, canvasElement }) => {
    const button = await canvas.findByRole('button', { name: '発表者モード' });
    const screen = canvas.getByTestId('screen');

    await expectInOneLine(button, screen);
    const counter = counterOf(canvasElement);
    if (counter === undefined) throw new Error('枚数の表示が無い');
    await expectInOneLine(counter, screen);
  },
});

export const PresenterLongTitleOnNarrowScreen = meta.story({
  args: { title: LONG_TITLE },
  parameters: {
    query: 'mode=presenter&session=story-session',
    vrt: { skip: true },
  },
  decorators: [inNarrowScreen],
  play: async ({ canvas, canvasElement }) => {
    await canvas.findByRole('region', { name: '現在のスライド' });

    const counter = counterOf(canvasElement);
    if (counter === undefined) throw new Error('枚数の表示が無い');
    await expectInOneLine(counter, canvas.getByTestId('screen'));
  },
});

// user-event の Tab は inert を見ないので、ブラウザがフォーカスを移すかどうかを focus() で確かめる
const takesFocus = (element: HTMLElement): boolean => {
  element.focus();
  return document.activeElement === element;
};

// デッキの下に隠れたサイトの枠へは、フォーカスが移らない
const expectOnlyDeckTakesFocus = async (
  canvasElement: HTMLElement,
  deck: HTMLElement,
): Promise<void> => {
  const controls = [
    ...canvasElement.querySelectorAll<HTMLElement>('a[href], button'),
  ];
  const site = controls.filter((control) => !deck.contains(control));
  await expect(site).not.toHaveLength(0);
  await expect(site.filter(takesFocus)).toHaveLength(0);
  await expect(
    controls.filter((control) => deck.contains(control)).some(takesFocus),
  ).toBe(true);
};

const centerOf = (element: Element): [number, number] => {
  const { x, y, width, height } = element.getBoundingClientRect();
  return [x + width / 2, y + height / 2];
};

export const SiteUnderViewerTakesNoFocus = meta.story({
  parameters: { hash: '#2', vrt: { skip: true } },
  decorators: [inGlobalLayout],
  play: async ({ canvas, canvasElement }) => {
    await expectOnlyDeckTakesFocus(
      canvasElement,
      await canvas.findByRole('region', { name: 'サンプルスライド' }),
    );
  },
});

export const SiteUnderPresenterTakesNoFocus = meta.story({
  parameters: {
    query: 'mode=presenter&session=story-session',
    hash: '#2',
    vrt: { skip: true },
  },
  decorators: [inGlobalLayout],
  play: async ({ canvas, canvasElement }) => {
    await expectOnlyDeckTakesFocus(
      canvasElement,
      await canvas.findByRole('region', {
        name: 'サンプルスライド - 発表者モード',
      }),
    );
  },
});

export const SiteComesBackAfterDeck = meta.story({
  ...underRouter,
  parameters: { vrt: { skip: true } },
  decorators: [...underRouter.decorators, inGlobalLayout],
  play: async ({ canvas }) => {
    await canvas.findByRole('region', { name: 'サンプルスライド' });
    const skipLink = canvas.getByRole('link', { name: '本文へ移動' });
    await expect(takesFocus(skipLink)).toBe(false);

    await navigation.navigate(NEXT_PAGE_PATHNAME).finished;

    await expect(await canvas.findByText('次のページ')).toBeInTheDocument();
    await expect(takesFocus(skipLink)).toBe(true);
  },
});

export const SpacePressesFocusedButton = meta.story({
  parameters: { hash: '#2', vrt: { skip: true } },
  play: async ({ canvas, canvasElement }) => {
    const prev = await canvas.findByRole('button', { name: '前のスライド' });
    prev.focus();

    await userEvent.keyboard(' ');

    await waitFor(async () => {
      await expect(counterOf(canvasElement)).toHaveTextContent('1 / 3');
    });
  },
});

export const FocusStaysOnNavAtTheEnd = meta.story({
  parameters: { hash: '#2', vrt: { skip: true } },
  play: async ({ canvas, canvasElement }) => {
    const next = await canvas.findByRole('button', { name: '次のスライド' });
    next.focus();

    await userEvent.keyboard('{Enter}');

    await waitFor(async () => {
      await expect(counterOf(canvasElement)).toHaveTextContent('3 / 3');
    });
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    await expect(next).toHaveFocus();
  },
});

export const AnnounceSlideWhilePresenting = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas }) => {
    spyOn(window, 'open').mockReturnValue(window);
    const status = await canvas.findByRole('status');
    await expect(status).toHaveTextContent('3枚中1枚目');

    await userEvent.click(canvas.getByRole('button', { name: '発表者モード' }));
    await userEvent.keyboard('{ArrowRight}');

    await expect(status).toHaveTextContent('3枚中2枚目');
  },
});

export const PresenterOnNarrowScreen = meta.story({
  parameters: {
    query: 'mode=presenter&session=story-session',
    vrt: { skip: true },
  },
  decorators: [inNarrowScreen],
  play: async ({ canvas }) => {
    const nextSlide = await canvas.findByText('スライド機能のご紹介');

    // 文字の位置は、描いたあとに画像の幅へ合わせて決まる
    await waitFor(async () => {
      const { width, height } = nextSlide.getBoundingClientRect();
      await expect(width).toBeGreaterThan(0);
      await expect(height).toBeGreaterThan(0);
      await expect(
        canvas
          .getByRole('region', { name: '次のスライド' })
          .contains(document.elementFromPoint(...centerOf(nextSlide))),
      ).toBe(true);
    });
  },
});

export const KeepUrlWhileLeaving = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, canvasElement }) => {
    await expect(
      await canvas.findByRole('heading', {
        level: 1,
        name: 'k8o のスライド機能',
      }),
    ).toBeInTheDocument();
    // router は移る先の URL を先に書き、着くまでデッキを残す。そのあいだを pathname だけ替えてまねる
    history.replaceState(history.state, '', `/talks${location.search}`);

    await userEvent.keyboard('{ArrowRight}');

    await expect(location.pathname).toBe('/talks');
    await expect(location.hash).toBe('');
    await expect(counterOf(canvasElement)).toHaveTextContent('1 / 3');
  },
});

export const PresenterKeepUrlWhileLeaving = meta.story({
  ...presenterLeaving,
  play: async ({ canvas, canvasElement }) => {
    await leavePresenter(canvasElement);

    const sent = await sentDuring(async () => {
      await userEvent.keyboard('{ArrowRight}');
    });

    await expect(location.pathname).toBe('/elsewhere');
    await expect(location.hash).toBe('');
    await expect(
      canvas.getByRole('region', { name: '現在のスライド' }),
    ).toHaveTextContent('スライド機能のご紹介');
    await expect(counterOf(canvasElement)).toHaveTextContent('2 / 3');
    // 観覧のタブを動かさない
    await expect(sent).toEqual([]);
  },
});

export const PresenterIgnoreSyncWhileLeaving = meta.story({
  ...presenterLeaving,
  play: async ({ canvas, canvasElement }) => {
    await leavePresenter(canvasElement);

    await sendToDeck({ type: 'sync', index: 2 });

    await expect(location.pathname).toBe('/elsewhere');
    await expect(location.hash).toBe('');
    await expect(
      canvas.getByRole('region', { name: '現在のスライド' }),
    ).toHaveTextContent('スライド機能のご紹介');
    await expect(counterOf(canvasElement)).toHaveTextContent('2 / 3');
  },
});

export const KeepSlideOnRedrawWhileLeaving = meta.story({
  ...underRouter,
  parameters: { hash: '#2', vrt: { skip: true } },
  play: async ({ canvas, canvasElement }) => {
    spyOn(window, 'open').mockReturnValue(window);
    await userEvent.click(
      await canvas.findByRole('button', { name: '発表者モード' }),
    );
    await expect(
      canvas.queryByRole('button', { name: '発表者モード' }),
    ).not.toBeInTheDocument();
    await leaveDeck();

    // 発表を終えると、移るあいだに描き直す
    await userEvent.keyboard('{Escape}');

    await expect(
      await canvas.findByRole('button', { name: '発表者モード' }),
    ).toBeInTheDocument();
    await expect(location.pathname).toBe('/elsewhere');
    await expect(counterOf(canvasElement)).toHaveTextContent('2 / 3');
    await expect(
      canvas.getByRole('heading', { name: 'スライド機能のご紹介' }),
    ).toBeInTheDocument();
  },
});

// 押したあとボタンにフォーカスが残り、Viewer の絵が変わるので分ける
export const OpenPresenterTab = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas }) => {
    const open = spyOn(window, 'open').mockReturnValue(null);
    await canvas.findByRole('heading', {
      level: 1,
      name: 'k8o のスライド機能',
    });

    await userEvent.keyboard('{ArrowRight}');
    await userEvent.click(canvas.getByRole('button', { name: '発表者モード' }));

    const session = sessionStorage.getItem('slide-session:sample-deck');
    await expect(session).toMatch(/^[\da-f-]{36}$/u);
    await expect(open).toHaveBeenCalledWith(
      `/talks/sample-deck?mode=presenter&session=${session ?? ''}#2`,
      '_blank',
    );
  },
});

// 発表者のタブは、URL の session のロックが空くのを待って観覧のタブが閉じたことを知る
export const PresenterWaitsForSession = meta.story({
  parameters: {
    query: 'mode=presenter&session=story-session',
    hash: '#2',
    vrt: { skip: true },
  },
  beforeEach: async () => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    const { promise: held, resolve: onHeld } =
      Promise.withResolvers<undefined>();
    void navigator.locks.request(viewerLockOf('story-session'), async () => {
      onHeld(undefined);
      return promise;
    });
    await held;
    return () => {
      resolve(undefined);
    };
  },
  play: async ({ canvas }) => {
    await canvas.findByRole('region', { name: '現在のスライド' });

    const { pending = [] } = await navigator.locks.query();
    await expect(pending.map(({ name }) => name)).toContain(
      viewerLockOf('story-session'),
    );
  },
});

// storage を塞いだブラウザは、window.sessionStorage を読むだけで投げる
const denySessionStorage = (): void => {
  spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
    throw new DOMException('denied', 'SecurityError');
  });
};

// 容量を使い切った sessionStorage は、読めても書くと投げる
const fillSessionStorage = (): void => {
  spyOn(window, 'sessionStorage', 'get').mockReturnValue({
    length: 0,
    clear: () => undefined,
    getItem: () => null,
    key: () => null,
    removeItem: () => undefined,
    setItem: () => {
      throw new DOMException('full', 'QuotaExceededError');
    },
  });
};

export const NavigateWithoutSessionStorage = meta.story({
  parameters: { vrt: { skip: true } },
  beforeEach: denySessionStorage,
  play: async ({ canvas, canvasElement }) => {
    await canvas.findByRole('heading', {
      level: 1,
      name: 'k8o のスライド機能',
    });

    const sent = await sentDuring(async () => {
      await userEvent.keyboard('{ArrowRight}');
    });

    await expect(
      await canvas.findByRole('heading', { name: 'スライド機能のご紹介' }),
    ).toBeInTheDocument();
    await expect(location.hash).toBe('#2');
    await expect(counterOf(canvasElement)).toHaveTextContent('2 / 3');
    await expect(sent).toEqual([{ type: 'sync', index: 1 }]);
  },
});

export const NavigateWhenSessionStorageIsFull = meta.story({
  parameters: { vrt: { skip: true } },
  beforeEach: fillSessionStorage,
  play: async ({ canvas, canvasElement }) => {
    await canvas.findByRole('heading', {
      level: 1,
      name: 'k8o のスライド機能',
    });

    await userEvent.keyboard('{ArrowRight}');

    await expect(location.hash).toBe('#2');
    await expect(counterOf(canvasElement)).toHaveTextContent('2 / 3');
  },
});

export const OpenPresenterTabWithoutSessionStorage = meta.story({
  parameters: { vrt: { skip: true } },
  beforeEach: denySessionStorage,
  play: async ({ canvas }) => {
    const open = spyOn(window, 'open').mockReturnValue(null);
    await canvas.findByRole('heading', {
      level: 1,
      name: 'k8o のスライド機能',
    });

    await userEvent.click(canvas.getByRole('button', { name: '発表者モード' }));

    const [presenterHref] = open.mock.calls[0] ?? [];
    const session = new URL(
      String(presenterHref),
      location.origin,
    ).searchParams.get('session');
    await expect(session).toMatch(/^[\da-f-]{36}$/u);
    const { held = [] } = await navigator.locks.query();
    await expect(held.map(({ name }) => name)).toContain(
      viewerLockOf(session ?? ''),
    );
  },
});
