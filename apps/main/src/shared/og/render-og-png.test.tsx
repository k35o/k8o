import type { SatoriOptions } from 'satori';
import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';

import { getMPlus2Font } from './og-assets';
import type { OgBackdrop } from './render-og-png';
import { renderOgBackdrop, renderOgPng } from './render-og-png';

const PNG_SIGNATURE = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

const fonts: SatoriOptions['fonts'] = [
  { name: 'M PLUS 2', data: getMPlus2Font(), style: 'normal', weight: 400 },
];

const RED = [255, 0, 0];
const BLUE = [0, 0, 255];

let backdrop: OgBackdrop;

beforeAll(async () => {
  backdrop = await renderOgBackdrop(
    <div
      style={{
        display: 'flex',
        width: '100%',
        height: '100%',
        background: '#ff0000',
      }}
    />,
  );
});

describe('renderOgPng', () => {
  describe('正常系', () => {
    it('1200×630 の PNG を、型を書いた応答で返す', async () => {
      const response = await renderOgPng(
        <div style={{ display: 'flex', fontFamily: '"M PLUS 2"' }}>
          記事のタイトル
        </div>,
        fonts,
        backdrop,
      );
      const png = new Uint8Array(await response.arrayBuffer());
      const view = new DataView(png.buffer);

      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('image/png');
      expect(png.slice(0, 8)).toStrictEqual(PNG_SIGNATURE);
      expect([view.getUint32(16), view.getUint32(20)]).toStrictEqual([
        1200, 630,
      ]);
    });

    it('背景の上に中身を重ね、中身の無い所には背景を残す', async () => {
      const response = await renderOgPng(
        <div
          style={{
            display: 'flex',
            width: 100,
            height: 100,
            background: '#0000ff',
          }}
        />,
        fonts,
        backdrop,
      );
      const { data, info } = await sharp(await response.arrayBuffer())
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const colorAt = (x: number, y: number): number[] => {
        const at = (y * info.width + x) * info.channels;
        return [...data.subarray(at, at + 3)];
      };

      expect(colorAt(50, 50)).toStrictEqual(BLUE);
      expect(colorAt(600, 300)).toStrictEqual(RED);
    });

    it('色を 256 色までに減らした、パレットの PNG にする', async () => {
      const response = await renderOgPng(
        <div style={{ display: 'flex', fontFamily: '"M PLUS 2"' }}>
          記事のタイトル
        </div>,
        fonts,
        backdrop,
      );
      const png = new Uint8Array(await response.arrayBuffer());

      // IHDR の color type。3 がパレット
      expect(png[25]).toBe(3);
    });
  });

  describe('異常系', () => {
    it('フォントに無い字があれば、豆腐で描かずに失敗する', async () => {
      await expect(
        renderOgPng(
          <div style={{ display: 'flex', fontFamily: '"M PLUS 2"' }}>
            前 → 後
          </div>,
          fonts,
          backdrop,
        ),
      ).rejects.toThrow('OG のフォントに字形が無い');
    });
  });
});
