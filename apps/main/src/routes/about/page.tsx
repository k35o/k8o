import type { ReactNode } from 'react';

import { PageMeta } from '@/components/site/page-meta/page-meta';
import { AboutIndex } from '@/features/about/ui/about-index/about-index';

export default function AboutPage(): ReactNode {
  return (
    <>
      <PageMeta
        description="k8oのプロフィールと、このサイトで公開しているコンテンツの紹介です。"
        path="/about"
        title="About"
      />
      <AboutIndex />
    </>
  );
}
