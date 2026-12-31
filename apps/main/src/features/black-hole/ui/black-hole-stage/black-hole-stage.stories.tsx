import type { FC } from 'react';
import { expect, spyOn, waitFor } from 'storybook/test';

import preview from '../../../../../.storybook/preview';
import { BlackHoleProvider } from '../black-hole-state/black-hole-state';
import { ReleaseButton } from '../release-button/release-button';
import { BlackHoleStage } from './black-hole-stage';

const PAGE_ID = 'black-hole-story-page';
const PAGE_TEXT = '近くの文字は曲がって見える。'.repeat(300);

const PageWithHole: FC = () => (
  <BlackHoleProvider>
    <main id={PAGE_ID}>
      <ReleaseButton />
      <p>{PAGE_TEXT}</p>
    </main>
    <BlackHoleStage pageId={PAGE_ID} />
  </BlackHoleProvider>
);

// 穴は毎フレーム動き、撮るたびに絵が変わる
const meta = preview.meta({
  title: 'app/black-hole/black-hole-stage',
  component: PageWithHole,
  parameters: { vrt: { skip: true } },
});

const RELEASE = { name: 'ブラックホールを放つ' };
const HOLE = { name: /^ブラックホール。/u };
const PANEL = { name: 'ブラックホール' };

const swallowedCount = (panel: HTMLElement): number =>
  Number(/\d+/u.exec(panel.textContent)?.[0]);

const calmMotion = (): (() => void) => {
  const original = window.matchMedia.bind(window);
  const spy = spyOn(window, 'matchMedia').mockImplementation((query) =>
    original(query.includes('prefers-reduced-motion') ? 'all' : query),
  );
  return () => {
    spy.mockRestore();
  };
};

export const ReturnsEverythingWhenEvaporated = meta.story({
  play: async ({ canvas, userEvent }) => {
    const page = canvas.getByRole('main');
    await userEvent.click(canvas.getByRole('button', RELEASE));
    const panel = await canvas.findByRole('group', PANEL);
    await waitFor(
      async () => {
        await expect(swallowedCount(panel)).toBeGreaterThan(0);
      },
      { timeout: 8000 },
    );
    await expect(getComputedStyle(page).filter).not.toBe('none');
    await expect(CSS.highlights.size).toBe(1);
    // 文字は隠すだけで、React の描いた DOM は書き換えない
    await expect(page).toHaveTextContent(PAGE_TEXT);

    const [evaporate] = canvas.getAllByRole('button', { name: '蒸発させる' });
    if (evaporate === undefined) throw new Error('蒸発させるボタンがない');
    await userEvent.click(evaporate);
    await waitFor(
      async () => {
        await expect(canvas.queryByRole('button', HOLE)).toBeNull();
      },
      { timeout: 8000 },
    );
    await expect(getComputedStyle(page).filter).toBe('none');
    await expect(CSS.highlights.size).toBe(0);
    await expect(canvas.getByRole('button', RELEASE)).toBeVisible();
  },
});

export const StaysStillWithReducedMotion = meta.story({
  beforeEach: calmMotion,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', RELEASE));
    const hole = await canvas.findByRole('button', HOLE);
    // 大きさが決まるまで待つ
    await new Promise((resolve) => setTimeout(resolve, 2500));
    const center = (): number => {
      const { top, height } = hole.getBoundingClientRect();
      return Math.round(top + height / 2);
    };
    const start = center();
    await new Promise((resolve) => setTimeout(resolve, 300));
    await expect(center()).toBe(start);

    hole.focus();
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    await waitFor(async () => {
      await expect(center()).toBe(start - 48);
    });
  },
});

// スライドは main の中から画面を覆うので、main を曲げると縮んでしまう
export const HidesOnSlides = meta.story({
  beforeEach: () => {
    const before = location.href;
    history.replaceState(history.state, '', '/talks/example');
    return () => {
      history.replaceState(history.state, '', before);
    };
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', RELEASE));
    await expect(
      await canvas.findByRole('button', { name: '蒸発させる' }),
    ).toBeVisible();
    await expect(canvas.queryByRole('group', PANEL)).toBeNull();
    await expect(getComputedStyle(canvas.getByRole('main')).filter).toBe(
      'none',
    );
  },
});
