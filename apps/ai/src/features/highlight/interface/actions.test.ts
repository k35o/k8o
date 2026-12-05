import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getAllowedSession } from '@/shared/auth/allowed-session';

import { highlightBlocks } from '../application/highlight';
import { highlightGenerated } from './actions';

vi.mock('@/shared/auth/allowed-session', () => ({
  getAllowedSession: vi.fn(),
}));
vi.mock('../application/highlight', () => ({
  highlightBlocks: vi.fn(),
}));

const BLOCKS = [{ code: 'const a = 1;', lang: 'ts' }];

beforeEach(() => {
  vi.mocked(getAllowedSession).mockResolvedValue({ userId: 'u1' });
  vi.mocked(highlightBlocks).mockResolvedValue([null]);
});

describe('highlightGenerated', () => {
  describe('正常系', () => {
    it('許された利用者なら、ブロックとテーマをハイライトに渡す', async () => {
      await highlightGenerated(BLOCKS, 'light');

      expect(highlightBlocks).toHaveBeenCalledExactlyOnceWith(BLOCKS, 'light');
    });
  });

  describe('異常系', () => {
    it('許されていない利用者には、ハイライトせずにブロックの数だけ null を返す', async () => {
      vi.mocked(getAllowedSession).mockResolvedValue(null);

      await expect(highlightGenerated(BLOCKS)).resolves.toStrictEqual([null]);
      expect(highlightBlocks).not.toHaveBeenCalled();
    });

    it('形の違うブロックは、セッションを確かめる前に空の配列で断る', async () => {
      await expect(
        highlightGenerated([{ code: 1, lang: 'ts' }] as never),
      ).resolves.toStrictEqual([]);
      expect(getAllowedSession).not.toHaveBeenCalled();
    });
  });
});
