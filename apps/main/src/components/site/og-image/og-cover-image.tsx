import { highlightCode } from '@repo/code-highlight/tokenize';
import type { ReactNode } from 'react';

import { getJetBrainsMonoFont } from '@/shared/og/og-assets';
import { renderOgPng } from '@/shared/og/render-og-png';

import {
  emWidth,
  mPlus2Font,
  ogBackdrop,
  OG_CONTENT_WIDTH,
  OgFrame,
  OgTitle,
  ogTitleFontSize,
} from './og-frame';

const PANEL_HEIGHT = 194;
const PANEL_RADIUS = 20;
const CODE_PADDING_X = 20;
const CODE_PADDING_Y = 16;
const CODE_LINE_HEIGHT = 1.5;
const MAX_CODE_FONT_SIZE = 26;
const TITLE_MAX_HEIGHT = 156;

const codeFontSize = (lines: readonly string[]): number =>
  Math.floor(
    Math.min(
      MAX_CODE_FONT_SIZE,
      (PANEL_HEIGHT - CODE_PADDING_Y * 2) / (lines.length * CODE_LINE_HEIGHT),
      (OG_CONTENT_WIDTH - CODE_PADDING_X * 2) /
        Math.max(1, ...lines.map((line) => emWidth(line))),
    ),
  );

const codePanel = async (code: string, lang: string): Promise<ReactNode> => {
  const highlighted = await highlightCode(code, lang);
  const fontSize = codeFontSize(code.split('\n'));

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        boxSizing: 'border-box',
        width: OG_CONTENT_WIDTH,
        height: PANEL_HEIGHT,
        paddingLeft: CODE_PADDING_X,
        paddingRight: CODE_PADDING_X,
        borderRadius: PANEL_RADIUS,
        backgroundColor: '#21252b',
        fontFamily: '"JetBrains Mono", "M PLUS 2"',
        fontSize,
      }}
    >
      {highlighted.map((line, lineIndex) => (
        <div
          key={`line-${lineIndex.toString()}`}
          style={{
            display: 'flex',
            height: fontSize * CODE_LINE_HEIGHT,
            alignItems: 'center',
          }}
        >
          {line.map(({ content, dark }, tokenIndex) => (
            <span
              key={`${lineIndex.toString()}-${tokenIndex.toString()}`}
              style={{ color: dark, whiteSpace: 'pre' }}
            >
              {content}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
};

type OgCoverImageProps = {
  title: string;
  // 画像の src は、横 5 : 縦 2 の画像の data URL
  cover:
    | { kind: 'code'; lang: string; code: string }
    | { kind: 'image'; src: string };
};

export async function OgCoverImage({
  title,
  cover,
}: OgCoverImageProps): Promise<Response> {
  return renderOgPng(
    <OgFrame>
      <OgTitle
        fontSize={ogTitleFontSize(title, {
          width: OG_CONTENT_WIDTH,
          maxHeight: TITLE_MAX_HEIGHT,
          sizes: [38, 36, 34, 32, 30],
          min: 28,
        })}
        title={title}
      />
      {cover.kind === 'code' ? (
        await codePanel(cover.code, cover.lang)
      ) : (
        <img
          alt=""
          height={PANEL_HEIGHT}
          src={cover.src}
          style={{ borderRadius: PANEL_RADIUS }}
          width={OG_CONTENT_WIDTH}
        />
      )}
    </OgFrame>,
    [
      mPlus2Font(),
      {
        name: 'JetBrains Mono',
        data: getJetBrainsMonoFont(),
        style: 'normal',
        weight: 400,
      },
    ],
    await ogBackdrop(),
  );
}
