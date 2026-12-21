import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { blogPath } from '@/features/blog/application/path';
import { getFrontmatter } from '@/shared/mdx/frontmatter';

import {
  BASELINE_PROBES,
  isProbeId,
  supportsBaseline,
} from './baseline-support';

const blogFeatureIds = new Set(
  await Promise.all(
    readdirSync(join(cwd(), 'src/content/blog'))
      .filter((name) => !name.startsWith('.'))
      .map(async (slug) => (await getFrontmatter(blogPath(slug))).featureIds),
  ).then((lists) => lists.flatMap((ids) => ids ?? [])),
);

const stubCss = (
  supported: Array<{ property: string; value: string }>,
): void => {
  vi.stubGlobal('CSS', {
    supports: (property: string, value: string) =>
      supported.some((s) => s.property === property && s.value === value),
  });
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('supportsBaseline', () => {
  describe('正常系', () => {
    it('試す機能がすべてあれば対応とする', () => {
      stubCss([
        { property: 'color', value: 'revert-rule' },
        { property: 'background-clip', value: 'border-area' },
      ]);
      expect(
        supportsBaseline(['revert-rule', 'background-clip-border-area']),
      ).toBe(true);
    });

    it('試す機能が無ければ対応とする', () => {
      expect(supportsBaseline([])).toBe(true);
    });
  });

  describe('異常系', () => {
    it('試す機能が 1 つでも無ければ非対応とする', () => {
      stubCss([{ property: 'color', value: 'revert-rule' }]);
      expect(
        supportsBaseline(['revert-rule', 'background-clip-border-area']),
      ).toBe(false);
    });
  });
});

describe('isProbeId', () => {
  describe('正常系', () => {
    it('試す関数がある機能を見分ける', () => {
      expect(isProbeId('revert-rule')).toBe(true);
    });
  });

  describe('異常系', () => {
    it('試す関数が無い機能は見分けない', () => {
      expect(isProbeId('zstd')).toBe(false);
    });

    it('Object の組み込みのプロパティ名を機能と取り違えない', () => {
      expect(isProbeId('toString')).toBe(false);
    });
  });
});

describe('BASELINE_PROBES', () => {
  describe('正常系', () => {
    it('どれかの記事が紹介した機能にだけ、試す関数を置く', () => {
      expect(
        Object.keys(BASELINE_PROBES).filter((id) => !blogFeatureIds.has(id)),
        '記事の featureIds に無い機能です。記事を消したなら、その機能の関数も消してください',
      ).toStrictEqual([]);
    });
  });
});
