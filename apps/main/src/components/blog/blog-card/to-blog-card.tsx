import { dateInJapan, formatDate } from '@repo/date';
import type { ReactNode } from 'react';

import type { BlogSummary } from '@/features/blog/interface/queries';

import { BlogCover } from '../blog-cover/blog-cover';

export type BlogCardItem = Pick<
  BlogSummary,
  'id' | 'slug' | 'tags' | 'title' | 'description'
> & {
  cover: ReactNode;
  year: number;
  publishedOn: string;
};

// 一覧はブラウザで絞り込んで描き直す。日付の処理をブラウザに持ち込むと、Temporal の無い
// ブラウザで一覧ごと落ちるので、ビルドで文字列にしてから渡す。コードの色付けも、ビルドで済ませた要素を渡す
export const toBlogCard = ({
  id,
  slug,
  tags,
  title,
  description,
  cover,
  createdAt,
}: BlogSummary): BlogCardItem => {
  const published = dateInJapan(createdAt);
  return {
    id,
    slug,
    tags,
    title,
    description,
    cover: cover === null ? null : <BlogCover cover={cover} slug={slug} />,
    year: published.year,
    publishedOn: formatDate(published, 'yyyy年M月d日'),
  };
};
