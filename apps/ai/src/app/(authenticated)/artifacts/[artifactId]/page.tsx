import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import type { ReactNode } from 'react';

import {
  loadArtifactForRoute,
  versionFromParam,
} from '@/features/artifacts/interface/queries';
import type { ArtifactForRoute } from '@/features/artifacts/interface/queries';
import { verifySession } from '@/shared/auth/verify-session';

import { ArtifactScreen } from '../_components/artifact-screen';
import { ArtifactSkeleton } from '../_components/artifact-skeleton';

const findArtifact = async ({
  params,
  searchParams,
}: PageProps<'/artifacts/[artifactId]'>): Promise<ArtifactForRoute | null> => {
  const { artifactId } = await params;
  const version = versionFromParam((await searchParams)['v']);
  return version === 'invalid'
    ? null
    : loadArtifactForRoute(artifactId, version);
};

export const generateMetadata = async (
  props: PageProps<'/artifacts/[artifactId]'>,
): Promise<Metadata> => {
  await verifySession();
  const artifact = await findArtifact(props);
  return { title: artifact === null ? '見つかりません' : '作ったもの' };
};

const Artifact = async (props: PageProps<'/artifacts/[artifactId]'>) => {
  await verifySession();
  const artifact = await findArtifact(props);
  if (artifact === null) {
    notFound();
  }
  return <ArtifactScreen artifact={artifact} />;
};

export default function Page(
  props: PageProps<'/artifacts/[artifactId]'>,
): ReactNode {
  return (
    <Suspense fallback={<ArtifactSkeleton />}>
      <Artifact {...props} />
    </Suspense>
  );
}
