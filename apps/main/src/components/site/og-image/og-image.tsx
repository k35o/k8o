import type { FC } from 'react';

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
// アイコンの svg は大きさを受け取らず、satori は大きさの無い svg を viewBox（16）の大きさで描くので、箱ごと拡大する
const ICON_VIEWBOX_SIZE = 16;

export async function OgImage({
  title,
  description,
  icon: Icon,
}: OgImageProps): Promise<Response> {
  return renderOgPng(
    <OgFrame cardStyle={{ padding: 40, paddingRight: CARD_PADDING_RIGHT }}>
      <OgJellyfishLegs />
      <div
        style={{
          position: 'absolute',
          right: -70,
          bottom: -90,
          display: 'flex',
          width: ICON_VIEWBOX_SIZE,
          height: ICON_VIEWBOX_SIZE,
          color: '#ccfbf1',
          transform: `scale(${(WATERMARK_SIZE / ICON_VIEWBOX_SIZE).toString()})`,
          transformOrigin: 'bottom right',
        }}
      >
        <Icon />
      </div>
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
