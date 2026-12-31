'use client';

import { href } from '@k8ordo/framework';
import { Anchor, Button, Heading } from '@k8ordo/ui';
import { useId } from 'react';
import type { FC } from 'react';

import styles from './not-found.module.css';

// キャラクターはトップの k8o の絵と同じ色にそろえ、テーマでは変えない
const LINE = '#22272e';
const SHIRT = '#f4f6f8';
const TENTACLE = '#3d8bd4';
const TIE = '#e5484d';

const INK_PATHS = [
  'M40 398 C220 392 420 402 600 396 S860 392 920 398',
  'M196 132 C170 190 140 245 108 300 C160 298 215 296 268 299',
  'M228 182 C226 250 230 320 228 394',
  'M356 252 C318 250 308 300 312 330 C316 372 340 384 360 382 C390 378 400 340 398 310 C396 274 386 252 356 252 Z',
  'M520 128 C494 186 468 240 440 292 C492 291 545 290 600 294',
  'M556 176 C552 250 556 322 553 394',
] as const;

const SPARKLES = [
  [121, 0, 1.9],
  [28, 106, 2.5],
  [-55, 96, 3],
  [-109, -29, 2.7],
  [40, -85, 2.1],
  [-30, -104, 1.3],
  [-43, -92, 3.4],
  [33, -84, 2.4],
  [100, -50, 2.7],
  [-107, -54, 3.4],
  [-70, 69, 3.2],
  [-47, 79, 1.9],
  [-90, 41, 3.4],
  [-107, -38, 3.3],
  [93, 34, 2.5],
  [-104, -5, 1.7],
  [77, -47, 2.1],
  [-63, 89, 3.4],
  [-95, -8, 2.2],
  [-21, 95, 2.2],
  [-54, 89, 2.7],
  [13, 114, 2.3],
  [73, -80, 2.7],
  [-107, -10, 2.9],
  [96, -36, 2.9],
  [-1, 104, 2],
  [-50, 86, 3.1],
  [67, -62, 3.2],
  [92, 46, 1.6],
  [109, 55, 1.7],
  [-64, -67, 2.3],
  [-79, -50, 3.4],
  [90, -76, 3.3],
  [97, -60, 1.9],
  [98, 6, 1.4],
  [111, 1, 1.8],
  [-6, -101, 2.9],
  [9, 114, 1.8],
  [-85, 81, 1.5],
  [-90, 6, 3.4],
  [-79, -87, 1.3],
  [78, -54, 3.5],
  [-104, -43, 1.8],
  [17, 91, 2.6],
] as const;

const TENTACLE_PATHS = [
  'M-40 129 C-54 169 -70 201 -106 215 C-136 225 -160 219 -176 225',
  'M-22 133 C-28 171 -18 191 -26 211 C-34 229 -56 227 -50 211 C-44 195 -10 203 -14 227',
  'M-2 135 C0 171 14 187 8 207 C2 225 22 233 32 221 C42 207 20 195 10 207',
  'M18 133 C28 171 10 195 24 215 C36 231 60 227 58 211',
  'M38 129 C56 165 76 191 94 215 C102 227 118 233 130 227',
  'M-48 97 C-78 107 -98 89 -90 65 C-85 50 -71 47 -66 59',
  'M48 97 C76 109 88 133 80 153 C73 169 88 181 102 173',
] as const;

const Illustration: FC = () => {
  const id = useId();
  const bubble = `${id}-bubble`;
  const iris = `${id}-iris`;
  return (
    <svg
      aria-hidden="true"
      className={styles.illustration}
      viewBox="20 40 920 380"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient cx="0.38" cy="0.34" id={bubble} r="0.75">
          <stop offset="0" stopColor="#f4fbff" />
          <stop offset="0.35" stopColor="#a9dcf7" />
          <stop offset="0.7" stopColor="#6f9fe6" />
          <stop offset="1" stopColor="#3f63c4" />
        </radialGradient>
        <linearGradient id={iris} x1="0.2" x2="0.85" y1="1" y2="0">
          <stop offset="0" stopColor="#e9e36b" stopOpacity="0.85" />
          <stop offset="0.45" stopColor="#7ee0c3" stopOpacity="0" />
          <stop offset="0.75" stopColor="#c58ae8" stopOpacity="0" />
          <stop offset="1" stopColor="#d77fe0" stopOpacity="0.8" />
        </linearGradient>
      </defs>
      <g
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={7}
      >
        {INK_PATHS.map((d) => (
          <path d={d} key={d} />
        ))}
      </g>
      <g fill="none" stroke="currentColor" strokeLinecap="round">
        <path
          d="M628 92 C626 70 660 64 663 86 C665 102 645 106 644 126"
          strokeWidth={6}
        />
        <path d="M644 146 L644 147" strokeWidth={9} />
      </g>
      <g transform="translate(770 165)">
        <g fill="currentColor" opacity="0.5">
          {SPARKLES.map(([cx, cy, r]) => (
            <circle cx={cx} cy={cy} key={`${String(cx)},${String(cy)}`} r={r} />
          ))}
        </g>
        <g
          fill="none"
          stroke={TENTACLE}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={6}
        >
          {TENTACLE_PATHS.map((d) => (
            <path d={d} key={d} />
          ))}
        </g>
        <path
          d="M-44 71 C-49 91 -53 111 -51 129 C-28 138 28 138 51 129 C53 111 49 91 44 71 Z"
          fill={SHIRT}
          stroke={LINE}
          strokeLinejoin="round"
          strokeWidth={4}
        />
        <circle fill={`url(#${bubble})`} r="80" />
        <circle fill={`url(#${iris})`} r="80" />
        <ellipse
          cx="-28"
          cy="-37"
          fill="#ffffff"
          opacity="0.55"
          rx="20"
          ry="11"
          transform="rotate(-30 -28 -37)"
        />
        <g fill="#ffffff" stroke={LINE} strokeWidth={4}>
          <circle cx="-33" cy="3" r="17" />
          <circle cx="26" cy="-1" r="21" />
        </g>
        <g fill={LINE}>
          <circle cx="-39" cy="5" r="4.5" />
          <circle cx="19" cy="2" r="5.5" />
        </g>
        <path
          d="M-10 47 L9 46"
          stroke={LINE}
          strokeLinecap="round"
          strokeWidth={4}
        />
        <g fill={SHIRT} stroke={LINE} strokeLinejoin="round" strokeWidth={4}>
          <path d="M-28 79 L0 97 L-12 115 Z" />
          <path d="M28 79 L0 97 L12 115 Z" />
        </g>
        <g fill={TIE} stroke={LINE} strokeLinejoin="round" strokeWidth={3}>
          <path d="M-6 97 L7 97 L5 108 L-4 108 Z" />
          <path d="M-4 108 L-9 127 L0 135 L9 127 L5 108 Z" />
        </g>
        <g fill="#ffffff">
          <circle cx="-2" cy="117" r="2" />
          <circle cx="3" cy="125" r="2" />
          <circle cx="-4" cy="127" r="1.8" />
        </g>
      </g>
    </svg>
  );
};

export const NotFound: FC = () => (
  <div className={styles.root}>
    <Illustration />
    <div className={styles.message}>
      <Heading level="h2">ページが見つかりませんでした</Heading>
      <p>URL が変わったか、ページがなくなった可能性があります。</p>
    </div>
    <Button href={href('/')} size="lg">
      トップへ戻る
    </Button>
    {/* sitemap.xml と llms.txt はファイルで、先読みするとペイロードの 404 を取りにいく */}
    <p className={styles.otherLinks}>
      <Anchor href={href('/blog')}>ブログ一覧</Anchor>・
      <Anchor data-k8ordo-prefetch={false} href="/sitemap.xml">
        サイトマップ
      </Anchor>
      ・
      <Anchor data-k8ordo-prefetch={false} href="/llms.txt">
        llms.txt
      </Anchor>
      からも探せます。
    </p>
  </div>
);
