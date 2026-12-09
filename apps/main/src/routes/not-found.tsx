import type { ReactNode } from 'react';

import { NotFound } from '@/components/site/not-found/not-found';
import { PageMeta } from '@/components/site/page-meta/page-meta';

export default function NotFoundPage(): ReactNode {
  return (
    <>
      <PageMeta noindex path="/" title="ページが見つかりません" />
      <NotFound />
    </>
  );
}
