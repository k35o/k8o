import type { ReactNode } from 'react';

import { PageMeta } from '@/components/site/page-meta/page-meta';
import { HexSenseIndex } from '@/features/hex-sense/ui/hex-sense-index/hex-sense-index';

export default function HexSensePage(): ReactNode {
  return (
    <>
      <PageMeta
        description="色からHexコードを当てたり、Hexコードから色を選ぶクイズです。"
        path="/hex-sense"
        title="Hex Sense"
      />
      <HexSenseIndex />
    </>
  );
}
