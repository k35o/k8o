import { loadDefaultJapaneseParser } from 'budoux';
import type { FC, ReactNode } from 'react';
import type { SatoriOptions } from 'satori';

import { getJellyfishLegsDataUrl } from '@/shared/og/get-jellyfish-legs-data-url';
import { getIconDataUrl, getMPlus2Font } from '@/shared/og/og-assets';
import { renderOgBackdrop } from '@/shared/og/render-og-png';
import type { OgBackdrop } from '@/shared/og/render-og-png';

export const mPlus2Font = (): SatoriOptions['fonts'][number] => ({
  name: 'M PLUS 2',
  data: getMPlus2Font(),
  style: 'normal',
  weight: 400,
});

export const TITLE_LINE_HEIGHT = 1.35;
const ASCII_WIDTH = 0.55;

// 題の字の大きさ。幅に 4 行までで、高さに収まる大きさを sizes の大きいほうから選び、どれも収まらなければ min。
// 折り返せない英単語が 1 行に収まらない大きさなら、収まるまで下げる
export const ogTitleFontSize = (
  title: string,
  {
    width,
    maxHeight,
    sizes,
    min,
  }: { width: number; maxHeight: number; sizes: number[]; min: number },
): number => {
  let units = 0;
  for (const char of title) {
    units += (char.codePointAt(0) ?? 0) < 128 ? ASCII_WIDTH : 1;
  }
  const fitted =
    sizes.find((size) => {
      const lines = Math.ceil((units * 1.3 * size) / width);
      return lines <= 4 && lines * size * TITLE_LINE_HEIGHT <= maxHeight;
    }) ?? min;
  // satori はハイフンでは折り返すので、ハイフンで区切った英数字の並びを 1 語と見る
  const longestWord = Math.max(
    0,
    ...(title.match(/[\x21-\x2C\x2E-\x7E]+/gu) ?? []).map(
      (word) => word.length,
    ),
  );
  return longestWord === 0
    ? fitted
    : Math.min(fitted, Math.floor(width / (longestWord * ASCII_WIDTH)));
};

// Slack やはてブは真ん中の 630×630 に切って出す。カードはその中に余白を残して収め、脇のカードはその外に置く
const CARD_WIDTH = 580;
const CARD_HEIGHT = 550;
const CARD_PADDING = 48;

export const OG_CONTENT_WIDTH = CARD_WIDTH - CARD_PADDING * 2;

const SOFT_SHADOW = '0 20px 40px -16px #64748b';

const SIDE_CARDS = [
  { x: -40, y: 60, rotate: -8, width: 260, height: 165 },
  { x: 950, y: 90, rotate: 8, width: 320, height: 200 },
  { x: 1015, y: 420, rotate: -10, width: 210, height: 135 },
];

// 画像からはみ出した filter: blur() は、sharp の SVG の描画だと端で薄くなるので、グラデーションでぼかす
const GLOWS = [
  { x: 1000, y: 100, radius: 520, rgb: '64, 223, 225' },
  { x: 150, y: 530, radius: 470, rgb: '71, 188, 220' },
];

const EYEBROW_ICON_SIZE = 28;

const OgWords: FC<{ text: string }> = ({ text }) =>
  loadDefaultJapaneseParser()
    .parse(text)
    .map((word, index) => (
      <span
        key={`${word}-${index.toString()}`}
        style={{
          display: 'block',
        }}
      >
        {word}
      </span>
    ));

const sideCards = (): ReactNode[] =>
  SIDE_CARDS.map((card) => (
    <div
      key={`${card.x.toString()}-${card.y.toString()}`}
      style={{
        position: 'absolute',
        left: card.x,
        top: card.y,
        width: card.width,
        height: card.height,
        boxSizing: 'border-box',
        padding: Math.round(card.height * 0.15),
        display: 'flex',
        flexDirection: 'column',
        gap: Math.round(card.height * 0.075),
        borderRadius: 20,
        background: '#ffffff',
        boxShadow: SOFT_SHADOW,
        transform: `rotate(${card.rotate.toString()}deg)`,
      }}
    >
      <div
        style={{
          display: 'flex',
          width: Math.round(card.width * 0.6),
          height: Math.round(card.height * 0.09),
          borderRadius: 9999,
          background: '#cbd5e1',
        }}
      />
      <div
        style={{
          display: 'flex',
          width: Math.round(card.width * 0.44),
          height: Math.round(card.height * 0.09),
          borderRadius: 9999,
          background: '#e2e8f0',
        }}
      />
    </div>
  ));

function OgSignature(): ReactNode {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 16,
      }}
    >
      <img
        alt="アイコン"
        height={56}
        src={getIconDataUrl()}
        style={{
          borderRadius: 9999,
          objectFit: 'cover',
          boxShadow: '0 10px 25px -5px #27272a',
        }}
        width={56}
      />
      <span
        style={{
          color: '#18181b',
          fontSize: 30,
        }}
      >
        k8o
      </span>
      <span
        style={{
          color: '#94a3b8',
          fontSize: 24,
          marginLeft: 4,
        }}
      >
        k8o.me
      </span>
    </div>
  );
}

// 背景の層と中身の層で、カードを同じ場所に置く
const canvasStyle = {
  alignItems: 'center',
  display: 'flex',
  justifyContent: 'center',
  width: '100%',
  height: '100%',
  position: 'relative',
  fontFamily: '"M PLUS 2"',
} as const;

const cardStyle = {
  // 位置を指定した背景と脇のカードより手前に描く
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'space-between',
  boxSizing: 'border-box',
  width: CARD_WIDTH,
  height: CARD_HEIGHT,
  padding: CARD_PADDING,
} as const;

// 背景と脇のカードを敷き、真ん中に、中身を載せるカードを置く
function Backdrop(): ReactNode {
  return (
    <div
      style={{
        ...canvasStyle,
        backgroundImage: 'linear-gradient(135deg, #cffafe 0%, #dbeafe 100%)',
      }}
    >
      {GLOWS.map(({ x, y, radius, rgb }) => (
        <div
          key={rgb}
          style={{
            position: 'absolute',
            left: x - radius,
            top: y - radius,
            width: radius * 2,
            height: radius * 2,
            backgroundImage: `radial-gradient(circle closest-side at center, rgba(${rgb}, 0.39) 0%, rgba(${rgb}, 0.33) 38%, rgba(${rgb}, 0.19) 57%, rgba(${rgb}, 0.06) 77%, rgba(${rgb}, 0) 100%)`,
            display: 'flex',
          }}
        />
      ))}
      <img
        alt=""
        height={320}
        src={getJellyfishLegsDataUrl()}
        style={{ position: 'absolute', bottom: 0, left: 0 }}
        width={320}
      />
      {sideCards()}
      <div
        style={{
          ...cardStyle,
          background: '#ffffff',
          borderRadius: 32,
          boxShadow: '0 25px 50px -12px #27272a',
        }}
      />
    </div>
  );
}

let backdrop: Promise<OgBackdrop> | undefined;

// どの画像でも同じ背景。影とグラデーションを描くのに、中身を描く何倍も時間がかかるので、1 度だけ描いて使い回す
export const ogBackdrop = (): Promise<OgBackdrop> =>
  (backdrop ??= renderOgBackdrop(<Backdrop />));

// 背景（ogBackdrop）の真ん中のカードに重ねる中身。上に区分のアイコンと名前（eyebrow。無ければ出さない）、
// 下に k8o の名前を置く。
// k8o の名前は、長い題に押されて下がるので、背景には描けない
export function OgFrame({
  eyebrow,
  children,
}: {
  eyebrow?: ReactNode;
  children: ReactNode;
}): ReactNode {
  return (
    <div style={canvasStyle}>
      <div style={cardStyle}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {eyebrow}
          {children}
        </div>
        <OgSignature />
      </div>
    </div>
  );
}

export function OgEyebrow({
  icon: Icon,
  label,
}: {
  icon: FC;
  label?: string | undefined;
}): ReactNode {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        color: '#0d9488',
      }}
    >
      <div
        style={{
          display: 'flex',
          width: EYEBROW_ICON_SIZE,
          height: EYEBROW_ICON_SIZE,
        }}
      >
        <Icon />
      </div>
      {label !== undefined && <span style={{ fontSize: 26 }}>{label}</span>}
    </div>
  );
}

export function OgTitle({
  title,
  description,
  fontSize,
}: {
  title: string;
  description?: string | undefined;
  fontSize: number;
}): ReactNode {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          color: '#0f172a',
          fontSize,
          lineHeight: TITLE_LINE_HEIGHT,
          letterSpacing: '-0.02em',
        }}
      >
        <OgWords text={title} />
      </div>
      {description !== undefined && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            color: '#475569',
            fontSize: 28,
            lineHeight: 1.6,
          }}
        >
          <OgWords text={description} />
        </div>
      )}
    </div>
  );
}
