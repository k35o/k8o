import type { ReactNode } from 'react';

import { PageMeta } from '@/components/site/page-meta/page-meta';
import { getLatestReleases } from '@/features/activity/interface/queries';
import { getArtifacts } from '@/features/artifacts/interface/artifacts';
import { ArtifactsIndex } from '@/features/artifacts/ui/artifacts-index/artifacts-index';

export default async function ArtifactsPage(): Promise<ReactNode> {
  const releases = await getLatestReleases(
    getArtifacts().flatMap(({ npmPackageName }) =>
      npmPackageName === null ? [] : [npmPackageName],
    ),
  );

  return (
    <>
      <PageMeta
        description="自作のライブラリやツール、設定をまとめています。"
        path="/artifacts"
        title="Artifacts"
      />
      <ArtifactsIndex releases={releases} />
    </>
  );
}
