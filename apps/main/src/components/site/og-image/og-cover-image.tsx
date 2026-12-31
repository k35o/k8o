import { highlightCode } from '@repo/code-highlight/tokenize';
import { loadDefaultJapaneseParser } from 'budoux';
import type { ReactNode } from 'react';

import { getJetBrainsMonoFont } from '@/shared/og/og-assets';
import { renderOgPng } from '@/shared/og/render-og-png';

import {
  mPlus2Font,
  ogBackdrop,
  OG_CONTENT_WIDTH,
  OgFrame,
  OgTitle,
  ogTitleFontSize,
  TITLE_LINE_HEIGHT,
} from './og-frame';

const PANEL_HEIGHT = 194;
const PANEL_RADIUS = 20;
const CODE_PADDING_X = 20;
const CODE_PADDING_Y = 16;
const CODE_LINE_HEIGHT = 1.5;
const MAX_CODE_FONT_SIZE = 26;
const TITLE_MAX_HEIGHT = 156;
const TITLE_FONT_SIZES = [38, 36, 34, 32, 30, 28];
const MIN_TITLE_FONT_SIZE = 28;

const isHalfWidth = (char: string): boolean => (char.codePointAt(0) ?? 0) < 256;

// 字の幅の、字の大きさに対する比。コードの半角は JetBrains Mono、それ以外は M PLUS 2 で描く
const emWidth = (line: string): number =>
  Array.from(line).reduce(
    (sum, char) => sum + (isHalfWidth(char) ? 0.6 : 1),
    0,
  );

const countLines = (widths: readonly number[], maxWidth: number): number => {
  let lines = 1;
  let filled = 0;
  for (const width of widths) {
    if (filled > 0 && filled + width > maxWidth) {
      lines += 1;
      filled = 0;
    }
    filled += width;
  }
  return lines;
};

// 題は文節ごとに折り返すので、字数からは行数が出ない。下の面が署名に重ならないよう、文節を詰めて数える
const titleFontSize = (title: string): number => {
  const widths = loadDefaultJapaneseParser()
    .parse(title)
    .map((word) => emWidth(word));

  return (
    TITLE_FONT_SIZES.find((size) => {
      const maxWidth = OG_CONTENT_WIDTH / size;
      return (
        widths.every((width) => width <= maxWidth) &&
        countLines(widths, maxWidth) * size * TITLE_LINE_HEIGHT <=
          TITLE_MAX_HEIGHT
      );
    }) ??
    ogTitleFontSize(title, {
      width: OG_CONTENT_WIDTH,
      maxHeight: TITLE_MAX_HEIGHT,
      sizes: [],
      min: MIN_TITLE_FONT_SIZE,
    })
  );
};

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
      <OgTitle fontSize={titleFontSize(title)} title={title} />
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
