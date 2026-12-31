import type { ReactNode } from 'react';
import satori from 'satori';
import type { SatoriOptions } from 'satori';
import sharp from 'sharp';

const WIDTH = 1200;
const HEIGHT = 630;

// 描き終えた背景。画素を並べただけのもの（1 画素 3 バイトの RGB）
export type OgBackdrop = Buffer;

const renderSvg = async (
  element: ReactNode,
  fonts: SatoriOptions['fonts'],
): Promise<Buffer> => {
  const svg = await satori(element, {
    width: WIDTH,
    height: HEIGHT,
    fonts,
    // satori は渡したフォントに無い字を豆腐で描いて通すので、ビルドを止める
    loadAdditionalAsset: (code, segment): Promise<never> =>
      Promise.reject(
        new Error(`OG のフォントに字形が無い（${code}）: ${segment}`),
      ),
  });
  return Buffer.from(svg);
};

export const renderOgBackdrop = async (
  element: ReactNode,
): Promise<OgBackdrop> =>
  sharp(await renderSvg(element, []))
    .removeAlpha()
    .raw()
    .toBuffer();

export const renderOgPng = async (
  element: ReactNode,
  fonts: SatoriOptions['fonts'],
  backdrop: OgBackdrop,
): Promise<Response> => {
  const png = await sharp(backdrop, {
    raw: { width: WIDTH, height: HEIGHT, channels: 3 },
  })
    .composite([{ input: await renderSvg(element, fonts) }])
    // 色を減らさないと、1 枚が 300KB ほどになる
    .png({ palette: true })
    .toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png' },
  });
};
