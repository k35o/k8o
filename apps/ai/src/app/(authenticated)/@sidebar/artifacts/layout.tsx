import { Suspense } from 'react';
import type { ReactNode } from 'react';

import { listArtifactsForRoute } from '@/features/artifacts/interface/queries';
import { verifySession } from '@/shared/auth/verify-session';

import { ArtifactListSlot } from '../../_components/artifact-list';
import {
  SidebarListSkeleton,
  SidebarSection,
} from '../../_components/tool-frame';

const Artifacts = async () => {
  await verifySession();
  const artifacts = await listArtifactsForRoute();
  return <ArtifactListSlot artifacts={artifacts} />;
};

// 生成物を移っても一覧を作り直さないよう、ページではなく layout に置く
export default function Layout({
  children,
}: {
  children: ReactNode;
}): ReactNode {
  return (
    <>
      <SidebarSection heading="作ったもの" newLabel="チャットで作る">
        <Suspense fallback={<SidebarListSkeleton />}>
          <Artifacts />
        </Suspense>
      </SidebarSection>
      {children}
    </>
  );
}
