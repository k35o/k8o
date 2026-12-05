import type { ReactNode } from 'react';

import { HexSenseIndex } from '@/components/hex-sense/hex-sense-index/hex-sense-index';
import { PageMeta } from '@/components/site/page-meta/page-meta';

export default function HexSensePage(): ReactNode {
  return (
    <>
      <PageMeta
        description="色からHexコードを当てたり、Hexコードから色を選ぶクイズです。"
        image={{ path: '/hex-sense/og.png', alt: 'Hex Sense' }}
        path="/hex-sense"
        title="Hex Sense"
      />
      <HexSenseIndex />
    </>
  );
}
