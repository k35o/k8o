import { describe, expect, it } from 'vitest';

import { articleLoaders } from './article-loaders.ts';
import { listArticleSlugs } from './path.ts';

describe('articleLoaders', () => {
  describe('正常系', () => {
    it('すべての記事を slug から引ける', () => {
      expect([...articleLoaders.keys()].toSorted()).toStrictEqual(
        listArticleSlugs().toSorted(),
      );
    });
  });
});
