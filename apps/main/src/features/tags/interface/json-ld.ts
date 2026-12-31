import { breadcrumbList } from '@/shared/site/json-ld';
import type { JsonLdObject } from '@/shared/site/json-ld';
import { SITE_URL } from '@/shared/site/site-url';

export function tagBreadcrumbJsonLd(tag: {
  id: number;
  name: string;
}): JsonLdObject {
  return breadcrumbList([
    { name: 'ホーム', url: SITE_URL },
    { name: 'Tags', url: `${SITE_URL}/tags` },
    { name: tag.name, url: `${SITE_URL}/tags/${tag.id.toString()}` },
  ]);
}
