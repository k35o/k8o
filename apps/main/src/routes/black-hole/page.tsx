import type { ReactNode } from 'react';

import { PageMeta } from '@/components/site/page-meta/page-meta';
import { BlackHoleIndex } from '@/features/black-hole/ui/black-hole-index/black-hole-index';
import Mechanics from '@/features/black-hole/ui/black-hole-index/mechanics.mdx';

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
