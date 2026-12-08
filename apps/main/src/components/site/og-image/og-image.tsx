import type { FC } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { renderOgPng } from '@/shared/og/render-og-png';

import {
  mPlus2Font,
  OgFrame,
  OgJellyfishLegs,
  OgTitleColumn,
  ogTitleFontSize,
} from './og-frame';

type OgImageProps = {
  title: string;
  description?: string;
  icon: FC;
};

const TEXT_AREA_WIDTH = 720;
// カードの幅 1100 から、左の余白 40・題の列の左の余白 16・字の幅を引き、右に透かしのアイコンの場所を空ける
const CARD_PADDING_RIGHT = 1100 - 40 - 16 - TEXT_AREA_WIDTH;

const WATERMARK_SIZE = 520;

// satori は img の SVG を単体の文書として読むので、名前空間と大きさを足し、currentColor の色を color で決める
const watermarkDataUrl = (Icon: FC): string => {
  const svg = renderToStaticMarkup(<Icon />).replace(
    '<svg ',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WATERMARK_SIZE.toString()}" height="${WATERMARK_SIZE.toString()}" color="#ccfbf1" `,
  );
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};

export async function OgImage({
  title,
  description,
  icon,
}: OgImageProps): Promise<Response> {
  return renderOgPng(
    <OgFrame cardStyle={{ padding: 40, paddingRight: CARD_PADDING_RIGHT }}>
      <OgJellyfishLegs />
      <img
        alt=""
        height={WATERMARK_SIZE}
        src={watermarkDataUrl(icon)}
        style={{ position: 'absolute', right: -70, bottom: -90 }}
        width={WATERMARK_SIZE}
      />
      <OgTitleColumn
        description={description}
        fontSize={ogTitleFontSize(title, {
          width: TEXT_AREA_WIDTH,
          maxHeight: description === undefined ? 320 : 200,
          sizes: [72, 64, 56, 48],
          min: 40,
        })}
        title={title}
      />
    </OgFrame>,
    [mPlus2Font()],
  );
}
