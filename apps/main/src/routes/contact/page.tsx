import type { ReactNode } from 'react';

import { PageMeta } from '@/components/site/page-meta/page-meta';
import { ContactIndex } from '@/features/contact/ui/contact-index/contact-index';

export default function ContactPage(): ReactNode {
  return (
    <>
      <PageMeta
        description="k8oへの連絡手段の一覧です。"
        path="/contact"
        title="Contact"
      />
      <ContactIndex />
    </>
  );
}
