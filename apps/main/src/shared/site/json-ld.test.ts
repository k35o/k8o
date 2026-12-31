import { describe, expect, it } from 'vitest';

import { serializeJsonLd } from './json-ld';

describe('serializeJsonLd', () => {
  describe('正常系', () => {
    it('オブジェクトをJSON文字列に変換するべき', () => {
      expect(serializeJsonLd({ '@type': 'Thing', name: 'k8o' })).toBe(
        '{"@type":"Thing","name":"k8o"}',
      );
    });

    it('undefinedの値を持つキーを出力しないべき', () => {
      expect(serializeJsonLd({ name: 'k8o', description: undefined })).toBe(
        '{"name":"k8o"}',
      );
    });
  });

  describe('エッジケース', () => {
    it('script要素を閉じうる < をエスケープするべき', () => {
      const serialized = serializeJsonLd({ name: '</script><script>' });
      expect(serialized).not.toContain('<');
      expect(JSON.parse(serialized)).toStrictEqual({
        name: '</script><script>',
      });
    });
  });
});
