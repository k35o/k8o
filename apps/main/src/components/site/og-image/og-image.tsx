import type { FC } from 'react';

import { renderOgPng } from '@/shared/og/render-og-png';

import {
  mPlus2Font,
  ogBackdrop,
  OG_CONTENT_WIDTH,
  OgFrame,
  OgTitle,
  ogTitleFontSize,
} from './og-frame';

type OgImageProps = {
  title: string;
  description?: string;
  icon: FC;
  label?: string;
};

export async function OgImage({
  title,
  description,
  icon,
  label,
}: OgImageProps): Promise<Response> {
  return renderOgPng(
    <OgFrame icon={icon} label={label}>
      <OgTitle
        description={description}
        fontSize={ogTitleFontSize(title, {
          width: OG_CONTENT_WIDTH,
          maxHeight: description === undefined ? 300 : 220,
          sizes: [64, 56, 48],
          min: 40,
        })}
        title={title}
      />
    </OgFrame>,
    [mPlus2Font()],
    await ogBackdrop(),
  );
}
