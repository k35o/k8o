import { afterEach, describe, expect, it, vi } from 'vitest';

import { sleep } from './sleep';

afterEach(() => {
  vi.useRealTimers();
});

describe('sleep', () => {
  it('指定した時間が経過した後にresolveする', async () => {
    vi.useFakeTimers();

    const onResolve = vi.fn();
    const promise = sleep(1000).then(onResolve);

    await vi.advanceTimersByTimeAsync(999);
    expect(onResolve).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await promise;
    expect(onResolve).toHaveBeenCalledOnce();
  });
});
