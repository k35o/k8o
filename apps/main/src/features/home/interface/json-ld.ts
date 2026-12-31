import { PERSON } from '@/shared/site/json-ld';
import type { JsonLdObject } from '@/shared/site/json-ld';
import { SITE_URL } from '@/shared/site/site-url';

export function websiteJsonLd(): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'k8o',
    url: SITE_URL,
    description: 'k8oの活動や制作物をまとめた個人サイト',
    inLanguage: 'ja',
    publisher: PERSON,
  };
}

export function personJsonLd(): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    ...PERSON,
    description:
      'TypeScriptとWeb標準が好きなWebフロントエンドエンジニア。フレームワークやデザインシステムをまとめたReactのパッケージ群k8ordoを開発している。',
    sameAs: [
      'https://x.com/k8ome',
      'https://github.com/k35o',
      'https://qiita.com/k8o',
    ],
  };
}
