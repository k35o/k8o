import type { ReactNode } from 'react';

import { BlackHoleIndex } from '@/components/black-hole/black-hole-index/black-hole-index';
import { PageMeta } from '@/components/site/page-meta/page-meta';
import Mechanics from '@/content/black-hole/mechanics.mdx';

export default function BlackHolePage(): ReactNode {
  return (
    <>
      <PageMeta
        description="このサイトにブラックホールを放ち、文字を曲げて飲み込ませます。"
        path="/black-hole"
        title="Black Hole"
      />
      <BlackHoleIndex Mechanics={Mechanics} />
    </>
  );
}
