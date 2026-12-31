import { existsSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { articleLoaders, coverImageLoaders } from './article-loaders.ts';
import { blogCoverImagePath, listArticleSlugs } from './path.ts';

describe('articleLoaders', () => {
  describe('正常系', () => {
    it('すべての記事を slug から引ける', () => {
      expect([...articleLoaders.keys()].toSorted()).toStrictEqual(
        listArticleSlugs().toSorted(),
      );
    });
  });
});

describe('coverImageLoaders', () => {
  describe('正常系', () => {
    it('_images/cover.png のある記事だけを slug から引ける', () => {
      expect([...coverImageLoaders.keys()].toSorted()).toStrictEqual(
        listArticleSlugs()
          .filter((slug) => existsSync(blogCoverImagePath(slug)))
          .toSorted(),
      );
    });
  });
});
