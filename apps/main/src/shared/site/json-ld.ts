import { SITE_URL } from '@/shared/site/site-url';

export const PERSON = {
  '@type': 'Person',
  name: 'k8o',
  url: SITE_URL,
  jobTitle: 'Webフロントエンドエンジニア',
} as const;

type JsonLdValue =
  | string
  | number
  | boolean
  | undefined
  | JsonLdObject
  | readonly JsonLdValue[];

export type JsonLdObject = {
  readonly [key: string]: JsonLdValue;
};

export function serializeJsonLd(data: JsonLdObject): string {
  // script要素内に埋め込むため、HTMLとして解釈されうる < をエスケープする
  return JSON.stringify(data).replaceAll('<', '\\u003c');
}

type BreadcrumbItem = {
  name: string;
  url: string;
};

export function breadcrumbList(items: readonly BreadcrumbItem[]): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}
