import type { BaselineFeature } from '@repo/helpers/baseline/model';
import { describe, expect, it } from 'vitest';

import { diffBaselineFeatures } from './baseline-diff.ts';
import { updateNotification } from './sync-notifications.ts';

const feature = (
  featureId: string,
  status: BaselineFeature['status'],
): BaselineFeature => ({
  featureId,
  name: `${featureId} の名前`,
  status,
  baselineDate: status === 'limited' ? null : '2026-01-01',
  resolvedDate: '2026-01-01',
  support: [],
});

describe('updateNotification', () => {
  describe('正常系', () => {
    it('Baseline に届いた機能の数を題にし、名前を本文に並べ、版ごとの dedupeKey を持つ', () => {
      const diff = diffBaselineFeatures(
        [feature('a', 'newly'), feature('b', 'newly'), feature('c', 'limited')],
        [],
      );

      expect(updateNotification('3.2.0', diff)).toStrictEqual({
        title: '2件の機能がBaseline Newly availableになりました',
        body: 'Newly available: a の名前、b の名前',
        dedupeKey: 'browser-support:v3.2.0',
      });
    });

    it('Newly から Widely に変わった機能は、Widely available に届いた機能と一緒に数える', () => {
      const diff = diffBaselineFeatures(
        [
          feature('a', 'newly'),
          feature('b', 'newly'),
          feature('c', 'widely'),
          feature('d', 'widely'),
        ],
        [feature('d', 'newly')],
      );

      expect(updateNotification('3.2.0', diff)).toStrictEqual({
        title:
          '2件の機能がBaseline Newly available、2件がWidely availableになりました',
        body: 'Newly available: a の名前、b の名前 / Widely available: c の名前、d の名前',
        dedupeKey: 'browser-support:v3.2.0',
      });
    });
  });

  describe('エッジケース', () => {
    it('Widely available に変わった機能だけなら、題と本文を Widely available だけにする', () => {
      const diff = diffBaselineFeatures(
        [feature('a', 'widely')],
        [feature('a', 'newly')],
      );

      expect(updateNotification('3.2.0', diff)).toMatchObject({
        title: '1件の機能がBaseline Widely availableになりました',
        body: 'Widely available: a の名前',
      });
    });

    it('名前は5件まで並べ、残りは件数にする', () => {
      const diff = diffBaselineFeatures(
        ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => feature(id, 'newly')),
        [],
      );

      expect(updateNotification('3.2.0', diff).body).toBe(
        'Newly available: a の名前、b の名前、c の名前、d の名前、e の名前ほか2件',
      );
    });
  });
});
