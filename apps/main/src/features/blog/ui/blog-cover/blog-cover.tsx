import { coverImageLoaders } from '@repo/blog/article-loaders';
import { highlightCode } from '@repo/code-highlight/tokenize';
import type { FC } from 'react';

import type { BlogSummary } from '@/features/blog/interface/queries';

import { BlogCoverView } from './blog-cover-view';

export const BlogCover: FC<{
  slug: string;
  cover: BlogSummary['cover'];
}> = async ({ slug, cover }) => {
  if (cover.kind === 'code') {
    const lines = await highlightCode(cover.code, cover.lang);
    return <BlogCoverView cover={{ kind: 'code', lines }} />;
  }
  const image = await coverImageLoaders.get(slug)?.();
  if (image === undefined) {
    throw new Error(`${slug} に _images/cover.png が無い`);
  }
  return <BlogCoverView cover={{ kind: 'image', image }} />;
};
