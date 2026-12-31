import { describe, expect, it } from 'vitest';

import { personJsonLd, websiteJsonLd } from './json-ld';

describe('websiteJsonLd', () => {
  describe('正常系', () => {
    it('WebSiteスキーマを返すべき', () => {
      expect(websiteJsonLd()).toMatchObject({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'k8o',
        url: 'https://k8o.me',
      });
    });
  });
});

describe('personJsonLd', () => {
  describe('正常系', () => {
    it('SNSアカウントをsameAsに含むPersonスキーマを返すべき', () => {
      expect(personJsonLd()).toMatchObject({
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: 'k8o',
        url: 'https://k8o.me',
        jobTitle: 'Webフロントエンドエンジニア',
        description:
          'TypeScriptとWeb標準が好きなWebフロントエンドエンジニア。フレームワークやデザインシステムをまとめたReactのパッケージ群k8ordoを開発している。',
        sameAs: [
          'https://x.com/k8ome',
          'https://github.com/k35o',
          'https://qiita.com/k8o',
        ],
      });
    });
  });
});
