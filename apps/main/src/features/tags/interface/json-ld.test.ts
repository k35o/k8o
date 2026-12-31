import { describe, expect, it } from 'vitest';

import { tagBreadcrumbJsonLd } from './json-ld';

describe('tagBreadcrumbJsonLd', () => {
  describe('正常系', () => {
    it('ホーム > Tags > タグ名の階層を持つBreadcrumbListを返すべき', () => {
      expect(tagBreadcrumbJsonLd({ id: 42, name: 'CSS' })).toMatchObject({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'ホーム',
            item: 'https://k8o.me',
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Tags',
            item: 'https://k8o.me/tags',
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: 'CSS',
            item: 'https://k8o.me/tags/42',
          },
        ],
      });
    });
  });
});
