import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { holdViewerLock, watchViewer } from './watch-viewer';

const TAB = { slug: 'sample-deck', sessionId: 'session' };
const HOUR_MS = 60 * 60 * 1000;

const cleanups: Array<() => void> = [];

const openViewer = (): (() => void) => {
  const close = holdViewerLock(TAB);
  cleanups.push(close);
  return close;
};

const openPresenter = (): { onStop: () => void; close: () => void } => {
  const onStop = vi.fn<() => void>();
  const close = watchViewer(TAB, onStop);
  cleanups.push(close);
  return { onStop, close };
};

describe('watchViewer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0)) cleanup();
    await vi.advanceTimersByTimeAsync(HOUR_MS);
    vi.useRealTimers();
  });

  it('観覧が開いているあいだは、どれだけ経っても知らせない', async () => {
    openViewer();
    const { onStop } = openPresenter();

    await vi.advanceTimersByTimeAsync(HOUR_MS);

    expect(onStop).not.toHaveBeenCalled();
  });

  it('観覧が閉じて 5 秒戻らなければ知らせる', async () => {
    const closeViewer = openViewer();
    const { onStop } = openPresenter();
    await vi.advanceTimersByTimeAsync(HOUR_MS);

    closeViewer();
    await vi.advanceTimersByTimeAsync(4900);
    expect(onStop).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);

    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('観覧の再読み込みでは知らせず、そのあとに閉じたら知らせる', async () => {
    const closeViewer = openViewer();
    const { onStop } = openPresenter();
    await vi.advanceTimersByTimeAsync(1000);

    closeViewer();
    await vi.advanceTimersByTimeAsync(2000);
    const closeReloaded = openViewer();
    await vi.advanceTimersByTimeAsync(HOUR_MS);
    expect(onStop).not.toHaveBeenCalled();

    closeReloaded();
    await vi.advanceTimersByTimeAsync(5100);
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('複製した観覧のタブが残っていれば知らせない', async () => {
    const closeViewer = openViewer();
    openViewer();
    const { onStop } = openPresenter();
    await vi.advanceTimersByTimeAsync(1000);

    closeViewer();
    await vi.advanceTimersByTimeAsync(HOUR_MS);

    expect(onStop).not.toHaveBeenCalled();
  });

  it('発表者の画面を離れたあとは知らせない', async () => {
    const closeViewer = openViewer();
    const { onStop, close } = openPresenter();
    await vi.advanceTimersByTimeAsync(1000);

    closeViewer();
    await vi.advanceTimersByTimeAsync(1000);
    close();
    await vi.advanceTimersByTimeAsync(HOUR_MS);

    expect(onStop).not.toHaveBeenCalled();
  });
});
