import { notFound } from '@k8ordo/framework';
import { getTags as _getTags } from '@repo/api/build-data';

import { getBlogContents } from '@/features/blog/interface/queries';
import type { BlogSummary } from '@/features/blog/interface/queries';
import {
  collectTagContents,
  summarizeTags,
} from '@/features/tags/application/tag-contents';
import type {
  TagContents,
  TagSummary,
} from '@/features/tags/application/tag-contents';
import { getTalks } from '@/features/talks/interface/queries';
import { memoizeInBuild } from '@/shared/cache/memoize-in-build';

type Talk = Awaited<ReturnType<typeof getTalks>>[number];

export type { TagSummary } from '@/features/tags/application/tag-contents';

export const getTags = memoizeInBuild(_getTags);

export const getTagSummaries = async (): Promise<TagSummary[]> => {
  const [tags, blogs] = await Promise.all([getTags(), getBlogContents()]);
  return summarizeTags(tags, blogs);
};

export const getTagContent = async (
  id: number,
): Promise<TagContents<BlogSummary, Talk>> => {
  const [tags, blogs, talks] = await Promise.all([
    getTags(),
    getBlogContents(),
    getTalks(),
  ]);
  const tag = tags.find((candidate) => candidate.id === id);
  if (tag === undefined) {
    notFound();
  }
  return collectTagContents({ tag, tags, blogs, talks });
};
