import type { ReactNode } from 'react';

import { Home } from '@/components/site/home/home';
import { HomeJsonLd } from '@/components/site/json-ld/home-json-ld';
import { PageMeta } from '@/components/site/page-meta/page-meta';
import { getActivity } from '@/features/activity/interface/queries';
import { getArtifacts } from '@/features/artifacts/interface/artifacts';
import { getFeatureBlogMap } from '@/features/blog/interface/queries';

export default async function HomePage(): Promise<ReactNode> {
  const [activity, featureBlogs] = await Promise.all([
    getActivity(getArtifacts()),
    getFeatureBlogMap(),
  ]);

  return (
    <>
      <PageMeta path="/" rssFeedPath="/blog/feed" />
      <HomeJsonLd />
      <Home activity={activity} featureBlogs={featureBlogs} />
    </>
  );
}
