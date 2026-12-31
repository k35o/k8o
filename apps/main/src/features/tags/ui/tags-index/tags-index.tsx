import type { FC } from 'react';

import type { TagSummary } from '@/features/tags/interface/queries';

import { TagChips } from '../tag-chips/tag-chips';
import { orderTags } from './order-tags';

const MAJOR_COUNT = 3;

export const TagsIndex: FC<{ tags: readonly TagSummary[] }> = ({ tags }) => (
  <TagChips
    tags={orderTags(tags).map((tag) => ({
      id: tag.id,
      name: tag.name,
      count: tag.count,
      major: tag.count >= MAJOR_COUNT,
    }))}
  />
);
