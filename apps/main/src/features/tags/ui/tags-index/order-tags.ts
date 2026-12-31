import type { TagSummary } from '@/features/tags/interface/queries';

export type IndexedTag = {
  id: number;
  name: string;
  count: number;
};

const sortKey = (name: string): string => name.replace(/^[^\p{L}\p{N}]+/u, '');

export const orderTags = (tags: readonly TagSummary[]): IndexedTag[] =>
  tags
    .map((tag) => ({
      id: tag.id,
      name: tag.name,
      count: tag.blogCount + tag.talkCount,
    }))
    .filter((tag) => tag.count > 0)
    .toSorted(
      (a, b) =>
        b.count - a.count ||
        sortKey(a.name).localeCompare(sortKey(b.name), 'ja', {
          sensitivity: 'base',
        }),
    );
