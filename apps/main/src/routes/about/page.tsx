import type { ReactNode } from 'react';

import { AboutIndex } from '@/components/about/about-index/about-index';
import { PageMeta } from '@/components/site/page-meta/page-meta';

export default function AboutPage(): ReactNode {
  return (
    <>
      <PageMeta
        canonical
        description="k8oのプロフィールと、このサイトで公開しているコンテンツの紹介です。"
        path="/about"
        title="About"
      />
      <AboutIndex />
    </>
  );
}
