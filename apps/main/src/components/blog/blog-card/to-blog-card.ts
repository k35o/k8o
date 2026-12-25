import { dateInJapan, formatDate } from '@repo/date';

import type { BlogSummary } from '@/features/blog/interface/queries';

export type BlogCardItem = Omit<BlogSummary, 'createdAt' | 'updatedAt'> & {
  year: number;
  publishedOn: string;
  updatedOn: string;
};

// 一覧はブラウザで絞り込んで描き直す。日付の処理をブラウザに持ち込むと、Temporal の無い
// ブラウザで一覧ごと落ちるので、ビルドで文字列にしてから渡す
export const toBlogCard = ({
  createdAt,
  updatedAt,
  ...blog
}: BlogSummary): BlogCardItem => {
  const published = dateInJapan(createdAt);
  return {
    ...blog,
    year: published.year,
    publishedOn: formatDate(published, 'yyyy年M月d日'),
    updatedOn: formatDate(dateInJapan(updatedAt), 'yyyy年M月d日'),
  };
};
