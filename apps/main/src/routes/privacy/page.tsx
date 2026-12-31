import type { ReactNode } from 'react';

import { PageMeta } from '@/components/site/page-meta/page-meta';
import { PrivacyIndex } from '@/features/privacy/ui/privacy-index/privacy-index';

export default function PrivacyPage(): ReactNode {
  return (
    <>
      <PageMeta
        description="k8o.meにおけるアクセス解析やお問い合わせ情報の取り扱いについて説明します。"
        path="/privacy"
        title="Privacy"
      />
      <PrivacyIndex />
    </>
  );
}
