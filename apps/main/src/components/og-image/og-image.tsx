import type { FC } from 'react';

import { renderOgPng } from '@/shared/og/render-og-png';

import {
  mPlus2Font,
  ogBackdrop,
  OG_CONTENT_WIDTH,
  OgEyebrow,
  OgFrame,
  OgTitle,
  ogTitleFontSize,
  ogTitleMaxHeight,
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
    <OgFrame eyebrow={<OgEyebrow icon={icon} label={label} />}>
      <OgTitle
        description={description}
        fontSize={ogTitleFontSize(title, {
          width: OG_CONTENT_WIDTH,
          maxHeight: ogTitleMaxHeight(description),
          sizes: [64, 56, 48, 44, 40, 36, 32],
          min: 28,
        })}
        title={title}
      />
    </OgFrame>,
    [mPlus2Font()],
    await ogBackdrop(),
  );
}
