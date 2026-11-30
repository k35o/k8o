import { describe, expect, it } from 'vitest';

import { parseCatalogProps, withoutNulls } from './catalog-props';

describe('withoutNulls', () => {
  describe('正常系', () => {
    it('null のキーを、入れ子のオブジェクトと配列の中まで落とす', () => {
      expect(
        withoutNulls({
          label: '保存',
          href: null,
          columns: [{ label: '名前', align: null }],
          nested: { size: null, tone: 'info' },
        }),
      ).toStrictEqual({
        label: '保存',
        columns: [{ label: '名前' }],
        nested: { tone: 'info' },
      });
    });
  });

  describe('エッジケース', () => {
    it('配列の要素の null は、並びを変えないよう残す', () => {
      expect(withoutNulls({ rows: [['りんご', null]] })).toStrictEqual({
        rows: [['りんご', null]],
      });
    });
  });
});

describe('parseCatalogProps', () => {
  describe('正常系', () => {
    it('catalog のスキーマに合う props を返す', () => {
      expect(
        parseCatalogProps('Button', { label: '保存', size: 'sm' }),
      ).toStrictEqual({ label: '保存', size: 'sm' });
    });

    it('null の prop は、書かなかったものとして落とす', () => {
      expect(
        parseCatalogProps('Button', { label: '保存', href: null }),
      ).toStrictEqual({ label: '保存' });
    });

    it('最上位の知らない prop は落とし、残りを返す', () => {
      expect(
        parseCatalogProps('Button', { label: '保存', onClick: 'submit' }),
      ).toStrictEqual({ label: '保存' });
    });
  });

  describe('異常系', () => {
    it('必須の prop が無ければ null を返す', () => {
      expect(parseCatalogProps('TextField', { name: 'name' })).toBeNull();
    });

    it('入れ子に知らないキーがあれば null を返す', () => {
      expect(
        parseCatalogProps('Table', {
          columns: [{ label: '名前', width: 80 }],
          rows: [['りんご']],
        }),
      ).toBeNull();
    });
  });

  describe('エッジケース', () => {
    it('state に結んだ prop は確かめず、返す props にも入れない', () => {
      expect(
        parseCatalogProps(
          'TextField',
          { name: 'name', label: 'お名前', defaultValue: 42 },
          'defaultValue',
        ),
      ).toStrictEqual({ name: 'name', label: 'お名前' });
    });
  });
});
