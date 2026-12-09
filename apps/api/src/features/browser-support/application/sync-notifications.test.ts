import type { BaselineFeature } from '@repo/helpers/baseline/model';
import { describe, expect, it } from 'vitest';

import { diffBaselineFeatures } from './baseline-diff';
import { updateNotification } from './sync-notifications';

const feature = (
  featureId: string,
  status: BaselineFeature['status'],
): BaselineFeature => ({
  featureId,
  name: featureId,
  status,
  baselineDate: status === 'limited' ? null : '2026-01-01',
  resolvedDate: '2026-01-01',
  support: [],
});

describe('updateNotification', () => {
  describe('正常系', () => {
    it('到達と遷移の件数を本文に並べ、版ごとの dedupeKey を持つ', () => {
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
        title: 'Browser Support更新',
        body: 'Newly: 2件、Widely: 1件、ステータス変更: 1件',
        dedupeKey: 'browser-support:v3.2.0',
      });
    });
  });

  describe('エッジケース', () => {
    it('本文は、0件の項目を省く', () => {
      const diff = diffBaselineFeatures(
        [feature('a', 'widely')],
        [feature('a', 'newly')],
      );

      expect(updateNotification('3.2.0', diff).body).toBe(
        'ステータス変更: 1件',
      );
    });
  });
});
