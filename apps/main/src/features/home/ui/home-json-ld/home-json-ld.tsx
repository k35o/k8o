import type { FC } from 'react';

import { JsonLd } from '@/components/site/json-ld/json-ld';
import { personJsonLd, websiteJsonLd } from '@/features/home/interface/json-ld';

export const HomeJsonLd: FC = () => (
  <>
    <JsonLd data={websiteJsonLd()} />
    <JsonLd data={personJsonLd()} />
  </>
);
