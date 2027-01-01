import type { ReactNode } from 'react';

import { PageMeta } from '@/components/page-meta/page-meta';
import { SpinSenseIndex } from '@/features/spin-sense/ui/spin-sense-index/spin-sense-index';

export default function SpinSensePage(): ReactNode {
  return (
    <>
      <PageMeta
        description="上向きと下向きのどちらの矢印が入るか、もう決まっているマスを1つ見つけるパズルです。"
        path="/spin-sense"
        title="Spin Sense"
      />
      <SpinSenseIndex />
    </>
  );
}
