import { describe, expect, it, vi } from 'vitest';

import config from '../vercel.json' with { type: 'json' };
import app from './index.ts';

vi.mock('@repo/database', () => ({ db: {} }));

// Vercel は、届いたままの字のパスを、大文字と小文字を区別せずに src と比べる
const refusedStatus = (
  path: string,
  headers: readonly string[] = [],
): number | undefined =>
  config.routes.find(
    ({ src, has = [] }) =>
      new RegExp(src, 'iu').test(path) &&
      has.every(({ key }) => headers.includes(key)),
  )?.status;

describe('vercel.json の routes', () => {
  describe('正常系', () => {
    it('どの経路も関数に届く', () => {
      const paths = app.routes
        .filter(({ path }) => !path.includes('*'))
        .map(({ path }) => path.replaceAll(/:\w+/gu, 'css-grid-2'));

      expect(paths).toContain('/public/browser-support/features/css-grid-2');
      expect(
        paths.filter((path) => refusedStatus(path) !== undefined),
      ).toStrictEqual([]);
    });

    it.each(['/mcp', '/cron/sync-articles'])(
      '%s は、Authorization を付けても関数に届く',
      (path) => {
        expect(refusedStatus(path, ['authorization'])).toBeUndefined();
      },
    );
  });

  // CDN のキャッシュは、パスの字ごとに分かれ、Authorization の付いた要求には使われない
  describe('異常系', () => {
    it.each([
      '/public/%72eading-list/summaries',
      '/%70ublic/reading-list/summaries',
      '/./public/reading-list/summaries',
      '/a/../public/reading-list/summaries',
      String.raw`/public\reading-list/summaries`,
    ])('字を替えて書いた %s は、関数に届く前に断る', (path) => {
      expect(refusedStatus(path)).toBe(404);
    });

    it('公開の経路は、Authorization が付いていたら、関数に届く前に断る', () => {
      expect(
        refusedStatus('/public/reading-list/summaries', ['authorization']),
      ).toBe(400);
    });
  });
});
