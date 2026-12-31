import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { OgImage } from './og-image';

function Icon() {
  return <svg viewBox="0 0 16 16" />;
}

describe('OgImage', () => {
  describe('正常系', () => {
    it('580×550 の白いカードを、背景と脇のカードより手前の真ん中に描く', async () => {
      const response = await OgImage({ title: 'k8o', icon: Icon });
      const { data, info } = await sharp(await response.arrayBuffer())
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const isWhite = (x: number, y: number): boolean => {
        const at = (y * info.width + x) * info.channels;
        return data.subarray(at, at + 3).every((value) => value >= 250);
      };

      // 字の無い行と列。カードは x が 310〜890、y が 40〜590 にある
      const row = Array.from({ length: 580 }, (_, i) => isWhite(310 + i, 400));
      const column = Array.from({ length: 550 }, (_, i) =>
        isWhite(850, 40 + i),
      );

      expect(row.every(Boolean)).toBe(true);
      expect(column.every(Boolean)).toBe(true);
      expect([isWhite(300, 400), isWhite(899, 400)]).toStrictEqual([
        false,
        false,
      ]);
      expect([isWhite(850, 30), isWhite(850, 599)]).toStrictEqual([
        false,
        false,
      ]);
    });
  });

  describe('エッジケース', () => {
    it.each([
      [
        'Panda CSSにみる、ライブラリを直接importしないCSS in JSだからできること',
        'JSConf JP 2026で発表したスライドです。',
      ],
      [
        'デザインシステムを一人で作り続けるために、やめたことと、いまも続けていること',
        'とても長い名前のフロントエンドカンファレンス2026で発表したスライドです。',
      ],
    ])(
      '長い題と説明でも、署名の上と下に余白を残す: %s',
      async (title, description) => {
        const response = await OgImage({
          title,
          description,
          icon: Icon,
          label: 'Talks',
        });
        const isBlank = async (
          top: number,
          height: number,
        ): Promise<boolean> => {
          // アイコンの影が落ちない右側を見る
          const data = await sharp(await response.clone().arrayBuffer())
            .extract({ left: 458, top, width: 384, height })
            .removeAlpha()
            .raw()
            .toBuffer();
          return data.every((value) => value === 255);
        };

        // 署名のアイコンは y が 486〜542 にある
        await expect(isBlank(470, 14)).resolves.toBe(true);
        await expect(isBlank(544, 40)).resolves.toBe(true);
      },
    );
  });
});
