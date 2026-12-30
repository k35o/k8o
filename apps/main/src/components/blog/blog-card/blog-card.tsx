import { href } from '@k8ordo/framework';
import type { FC, ReactNode } from 'react';

import { ContentCard } from '@/components/site/content-card/content-card';

type BlogCardProps = {
  slug: string;
  tags: string[];
  title: string;
  description: string | null;
  cover?: ReactNode;
  publishedOn: string;
};

export const BlogCard: FC<BlogCardProps> = ({ slug, ...props }) => (
  <ContentCard
    {...props}
    headingType="h4"
    href={href('/blog/:slug', { slug })}
  />
);
