import type { ImportedImage } from '@k8ordo/framework';
import { highlightCode } from '@repo/code-highlight/tokenize';
import type { FC } from 'react';

import type { BlogSummary } from '@/features/blog/interface/queries';
import { loadersBySlug } from '@/shared/glob/loaders-by-slug';

import { BlogCoverView } from './blog-cover-view';

const loadImage = loadersBySlug(
  import.meta.glob<ImportedImage>('@content/blog/*/_images/cover.png', {
    query: '?img',
    import: 'default',
  }),
  /\/blog\/([a-z0-9-]+)\/_images\/cover\.png$/u,
);

export const BlogCover: FC<{
  slug: string;
  cover: NonNullable<BlogSummary['cover']>;
}> = async ({ slug, cover }) => {
  if (cover.kind === 'code') {
    const lines = await highlightCode(cover.code, cover.lang);
    return <BlogCoverView cover={{ kind: 'code', lines }} />;
  }
  const image = await loadImage.get(slug)?.();
  if (image === undefined) {
    throw new Error(`${slug} に _images/cover.png が無い`);
  }
  return <BlogCoverView cover={{ kind: 'image', image }} />;
};
