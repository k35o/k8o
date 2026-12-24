import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchPublishedVersions } from './npm-registry';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchPublishedVersions', () => {
  describe('正常系', () => {
    it('パッケージの作成と更新の時刻を除いた、版ごとの公開の時刻を返す', async () => {
      fetchMock.mockResolvedValue(
        Response.json({
          name: '@k8ordo/ui',
          time: {
            created: '2026-10-01T00:00:00.000Z',
            modified: '2026-11-13T02:00:00.000Z',
            '2.3.0': '2026-11-06T01:00:00.000Z',
            '3.0.0': '2026-11-13T02:00:00.000Z',
          },
        }),
      );

      await expect(fetchPublishedVersions('@k8ordo/ui')).resolves.toStrictEqual(
        [
          { version: '2.3.0', publishedAt: '2026-11-06T01:00:00.000Z' },
          { version: '3.0.0', publishedAt: '2026-11-13T02:00:00.000Z' },
        ],
      );
    });

    it('時刻の表が空なら、版が無いものとして空を返す', async () => {
      fetchMock.mockResolvedValue(Response.json({ time: {} }));

      await expect(fetchPublishedVersions('@k8ordo/ui')).resolves.toStrictEqual(
        [],
      );
    });
  });

  describe('異常系', () => {
    it.each([
      ['本文が null', null],
      ['時刻の表が無い', { name: '@k8ordo/ui' }],
      ['時刻の表が null', { time: null }],
      ['時刻の表が配列', { time: ['2026-11-06T01:00:00.000Z'] }],
      ['時刻が文字列でない', { time: { '2.3.0': 1_793_926_800_000 } }],
      ['時刻が null', { time: { '2.3.0': null } }],
    ])(
      '版ごとの時刻を読めない応答は、版が無いものとせずに失敗にする（%s）',
      async (_, body) => {
        fetchMock.mockResolvedValue(Response.json(body));

        await expect(fetchPublishedVersions('@k8ordo/ui')).rejects.toThrow(
          'npm のレジストリが @k8ordo/ui の版ごとの公開の時刻を返しませんでした',
        );
      },
    );

    it('レジストリが失敗を返したら、ステータスを添えて失敗にする', async () => {
      fetchMock.mockResolvedValue(new Response(null, { status: 503 }));

      await expect(fetchPublishedVersions('@k8ordo/ui')).rejects.toThrow(
        'npm のレジストリが @k8ordo/ui に 503 を返しました',
      );
    });
  });
});
