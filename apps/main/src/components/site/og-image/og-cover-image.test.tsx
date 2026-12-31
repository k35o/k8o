import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { OgCoverImage } from './og-cover-image';

type Region = { left: number; top: number; width: number; height: number };

// 1 行の題のときの、コードや画像を出す面。x が 358〜842、y が 163〜357 にある
const PANEL = { left: 358, top: 163, width: 484, height: 194 };

const pixels = async (
  response: Response,
  region: Region,
): Promise<string[]> => {
  const data = await sharp(await response.arrayBuffer())
    .extract(region)
    .removeAlpha()
    .raw()
    .toBuffer();
  return Array.from({ length: data.length / 3 }, (_, i) =>
    data.subarray(i * 3, i * 3 + 3).toString('hex'),
  );
};

describe('OgCoverImage', () => {
  describe('正常系', () => {
    it('6 行で全角 20 字のコードも、面の四辺の内側に余白を残して描く', async () => {
      const response = await OgCoverImage({
        title: 'k8o',
        cover: {
          kind: 'code',
          lang: 'js',
          code: Array.from({ length: 6 }, () => `//${'あ'.repeat(19)}`).join(
            '\n',
          ),
        },
      });
      const { left, top, width, height } = PANEL;
      const edges = await Promise.all(
        [
          { left: left + 2, top: top + 30, width: 14, height: height - 60 },
          {
            left: left + width - 16,
            top: top + 30,
            width: 14,
            height: height - 60,
          },
          { left: left + 30, top: top + 2, width: width - 60, height: 10 },
          {
            left: left + 30,
            top: top + height - 12,
            width: width - 60,
            height: 10,
          },
        ].map((region) => pixels(response.clone(), region)),
      );

      expect(new Set(edges.flat()).size).toBe(1);
      expect(new Set(await pixels(response, PANEL)).size).toBeGreaterThan(1);
    });

    it('画像を、コードと同じ面いっぱいに描く', async () => {
      const png = await sharp({
        create: {
          width: 1200,
          height: 480,
          channels: 3,
          background: '#ff0000',
        },
      })
        .png()
        .toBuffer();
      const response = await OgCoverImage({
        title: 'k8o',
        cover: {
          kind: 'image',
          src: `data:image/png;base64,${png.toString('base64')}`,
        },
      });

      const colors = await pixels(response, {
        left: PANEL.left + 20,
        top: PANEL.top + 2,
        width: PANEL.width - 40,
        height: PANEL.height - 4,
      });

      expect(new Set(colors)).toStrictEqual(new Set(['ff0000']));
    });
  });

  describe('エッジケース', () => {
    it.each([
      'background-clip: border-areaでボーダーをグラデーションにする',
      'Popover APIでツールチップやドロップダウンをJSなしで作る',
    ])(
      '文節で折り返して行が増える題でも、面と署名のあいだを空ける: %s',
      async (title) => {
        const response = await OgCoverImage({
          title,
          cover: { kind: 'code', lang: 'js', code: 'a' },
        });

        // 署名のアイコンの上端は y が 486。アイコンの影が落ちない右側を見る
        const gap = await pixels(response, {
          left: PANEL.left + 100,
          top: 470,
          width: PANEL.width - 100,
          height: 14,
        });

        expect(new Set(gap)).toStrictEqual(new Set(['ffffff']));
      },
    );
  });

  describe('異常系', () => {
    it('色付けに対応していない言語のコードは投げる', async () => {
      await expect(
        OgCoverImage({
          title: 'k8o',
          cover: { kind: 'code', lang: 'tss', code: 'a' },
        }),
      ).rejects.toThrow(/tss/u);
    });
  });
});
