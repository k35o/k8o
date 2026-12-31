import { expect, waitFor } from 'storybook/test';

import {
  LACKING_BASELINE_CHECKS,
  lackBaseline,
  lackGetOrInsertComputed,
  lackTemporal,
} from '@/features/browser-support/ui/browser-support-notice/lack-baseline-story';

import preview from '../../../../.storybook/preview';
import { GlobalLayout } from './global-layout';

const meta = preview.meta({
  title: 'app/globals/global-layout',
  component: GlobalLayout,
  args: { children: null },
});

export const Primary = meta.story();

// Tab の最初の止まり先がスキップリンクで、行き先は main。押したあとの Tab が main の中から始まるのは
// ブラウザの働きで、userEvent.tab() はそれをまねないので、ここでは見ない。字はフォーカスしているあいだだけ描き、名前は描かないあいだも同じ字から出る
export const SkipLink = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    const skipLink = canvas.getByRole('link', { name: '本文へ移動' });
    const label = canvas.getByText('本文へ移動');
    // vitest のブラウザの殻は <base target="_parent"> を置き、リンクが親の枠を移して試験が切れる
    skipLink.setAttribute('target', '_self');
    await expect(label).not.toBeVisible();

    await userEvent.tab();
    await expect(skipLink).toHaveFocus();
    await expect(label).toBeVisible();
    await expect(skipLink.getBoundingClientRect().width).toBeGreaterThan(1);

    await userEvent.keyboard('{Enter}');
    await expect(document.querySelector(':target')).toBe(
      canvas.getByRole('main'),
    );
    await expect(label).not.toBeVisible();
    await expect(skipLink.getBoundingClientRect().width).toBe(1);
  },
});

// main がフォーカスを受けると、本文を押したあとの Tab が、押した所ではなく本文の先頭へ戻る
export const ClickingBodyKeepsTabOrder = meta.story({
  args: { children: <p>ページの本文</p> },
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText('ページの本文'));
    await expect(canvas.getByRole('main')).not.toHaveFocus();
  },
});

const LONG_PAGE = <div style={{ height: '300vh' }}>長いページ</div>;

const scrollDown = async (bar: Element | null): Promise<void> => {
  window.scrollTo({ top: 600, behavior: 'instant' });
  await waitFor(async () => {
    await expect(bar).toHaveAttribute('data-scrolling-down', 'true');
  });
  await Promise.all(
    (bar?.getAnimations() ?? []).map((animation) => animation.finished),
  );
};

const scrollBack = (): void => {
  window.scrollTo({ top: 0, behavior: 'instant' });
};

// 下へスクロールするとヘッダーは隠れるが、Lab のパネルを開いているあいだは残る
export const HeaderStaysWhileLabIsOpen = meta.story({
  args: { children: LONG_PAGE },
  globals: { viewport: { value: 'desktop' } },
  parameters: { vrt: { skip: true } },
  afterEach: scrollBack,
  play: async ({ canvas, userEvent }) => {
    const header = canvas.getByRole('banner');
    await scrollDown(header);
    await expect(header.getBoundingClientRect().bottom).toBeLessThanOrEqual(0);

    scrollBack();
    await waitFor(async () => {
      await expect(header).toHaveAttribute('data-scrolling-down', 'false');
    });
    await userEvent.click(canvas.getByRole('button', { name: 'Lab' }));
    await canvas.findByRole('dialog', { name: 'Lab' });
    await scrollDown(header);
    await expect(header.getBoundingClientRect().top).toBe(0);
  },
});

// 狭い幅では、ドックが同じように振る舞う
export const DockStaysWhileLabIsOpen = meta.story({
  args: { children: LONG_PAGE },
  globals: { viewport: { value: 'mobile1' } },
  parameters: { vrt: { skip: true } },
  afterEach: scrollBack,
  play: async ({ canvas, userEvent }) => {
    const nav = canvas.getByRole('navigation', { name: 'メイン' });
    const dock = nav.parentElement;
    await scrollDown(dock);
    await expect(nav.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      window.innerHeight,
    );

    scrollBack();
    await waitFor(async () => {
      await expect(dock).toHaveAttribute('data-scrolling-down', 'false');
    });
    await userEvent.click(canvas.getByRole('button', { name: 'Lab' }));
    await canvas.findByRole('dialog', { name: 'Lab' });
    await scrollDown(dock);
    await expect(nav.getBoundingClientRect().bottom).toBeLessThan(
      window.innerHeight,
    );
  },
});

// 上へのスクロールで出てくるヘッダーが、Shift+Tab で戻ったときのフォーカスを覆わない
export const ScrollPaddingClearsHeader = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas }) => {
    const header = canvas.getByRole('banner');
    const scrollPaddingTop = Number.parseFloat(
      getComputedStyle(document.documentElement).scrollPaddingTop,
    );

    await expect(scrollPaddingTop).toBeGreaterThanOrEqual(
      header.getBoundingClientRect().height,
    );
  },
});

// フッターの下に GlobalLayout が取っている空き
const spaceBelowFooter = (footer: HTMLElement): number => {
  const layout = footer.parentElement;
  if (layout === null) {
    throw new Error('フッターの親がありません');
  }
  return (
    layout.getBoundingClientRect().bottom -
    footer.getBoundingClientRect().bottom
  );
};

// 狭い幅では、いちばん下までスクロールしても、ドックがフッターとフォーカスした要素を覆わない
export const DockClearsFooter = meta.story({
  globals: { viewport: { value: 'mobile1' } },
  parameters: { vrt: { skip: true } },
  play: async ({ canvas }) => {
    const dock = canvas.getByRole('navigation', { name: 'メイン' });
    const covered = window.innerHeight - dock.getBoundingClientRect().top;

    await expect(covered).toBeGreaterThan(0);
    await expect(
      spaceBelowFooter(canvas.getByRole('contentinfo')),
    ).toBeGreaterThanOrEqual(covered);
    await expect(
      Number.parseFloat(
        getComputedStyle(document.documentElement).scrollPaddingBottom,
      ),
    ).toBeGreaterThanOrEqual(covered);
  },
});

// 下に固定するものが無い幅では、フッターの下を空けない
export const NoSpaceBelowFooterOnWide = meta.story({
  globals: { viewport: { value: 'desktop' } },
  parameters: { vrt: { skip: true } },
  play: async ({ canvas }) => {
    await expect(spaceBelowFooter(canvas.getByRole('contentinfo'))).toBe(0);
    await expect(
      getComputedStyle(document.documentElement).scrollPaddingBottom,
    ).toBe('0px');
  },
});

// Baseline の機能が揃っていないブラウザには、最上部に常時バナーが出る。
export const UnsupportedBrowser = meta.story({
  args: { baselineChecks: LACKING_BASELINE_CHECKS },
  beforeEach: lackBaseline,
  // バナーはクライアント側のブラウザ判定後に描画されるため、表示を待ってから
  // VRT のスクリーンショットが撮影されるようにする
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('alert')).toBeInTheDocument();
  },
});

// 今年を求められなくても、ビルドした年に替わるだけで、ページの残りは描く
export const WithoutTemporal = meta.story({
  args: { children: <p>ページの本文</p> },
  parameters: { vrt: { skip: true } },
  beforeEach: lackTemporal,
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText(/^©︎ 2024〜\d{4} k8o\. All Rights Reserved\.$/u),
    ).toBeInTheDocument();
    await expect(canvas.getByText('ページの本文')).toBeInTheDocument();
    await expect(
      canvas.getByRole('heading', { level: 1, name: 'k8o' }),
    ).toBeInTheDocument();
  },
});

// 新しい Map のメソッドが無くても、ヘッダーとナビゲーションは残る
export const WithoutGetOrInsertComputed = meta.story({
  args: { children: <p>ページの本文</p> },
  parameters: { vrt: { skip: true } },
  beforeEach: lackGetOrInsertComputed,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('banner')).toBeInTheDocument();
    await expect(
      canvas.getByRole('navigation', { name: 'メイン' }),
    ).toBeInTheDocument();
    await expect(canvas.getByText('ページの本文')).toBeInTheDocument();
  },
});
