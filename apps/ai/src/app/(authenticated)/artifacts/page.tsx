import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ArtifactsGuide } from './_components/artifacts-guide';

export const metadata: Metadata = {
  title: '作ったもの',
};

export default function Page(): ReactNode {
  return <ArtifactsGuide />;
}
