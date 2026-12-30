'use client';

import { useId, useRef } from 'react';
import type { FC } from 'react';

import { useSway } from '@/components/site/water/use-sway';

import styles from './reading-jellyfish.module.css';

// 絵の中の色なので、テーマでは変えない。線と本は 404 の絵とそろえる
const LINE = '#22272e';
const PAPER = '#f4f6f8';
const COVER = '#e5484d';
const LEG = '#1f9c8a';
const CHEEK = '#f08a9a';

const LEGS = [
  'M-56 36 C-74 86 -86 128 -80 168 C-76 200 -104 214 -126 202',
  'M-28 40 C-36 100 -22 150 -36 190 C-44 214 -70 216 -64 198 C-58 184 -36 198 -42 222',
  'M0 42 C8 100 -10 150 4 192 C9 208 6 218 0 226',
  'M28 40 C38 100 20 150 36 192 C46 216 72 214 64 197 C56 184 38 200 46 223',
  'M56 36 C76 88 86 128 80 166 C76 200 102 216 126 200',
];

const ARMS = [
  'M-70 30 C-98 58 -88 100 -52 104 C-40 105 -32 100 -26 96',
  'M70 30 C98 58 88 96 54 98 C42 98 34 94 28 90',
];

const HEAD =
  'M-84 28C-92 -50 -52 -84 0 -84C52 -84 92 -50 84 28C82 44 64 46 56 34C48 48 34 48 28 36C18 50 -18 50 -28 36C-34 48 -48 48 -56 34C-64 46 -82 44 -84 28Z';

const SPARKLES = [
  { cx: -112, cy: -34, r: 6 },
  { cx: -100, cy: -66, r: 3.4 },
  { cx: -122, cy: 8, r: 3 },
  { cx: 104, cy: -52, r: 4.4 },
  { cx: 118, cy: -20, r: 7 },
  { cx: 110, cy: 22, r: 3 },
  { cx: 86, cy: -86, r: 3 },
  { cx: -70, cy: -94, r: 4.2 },
];

const COVER_DOTS = [
  [-8, 76],
  [10, 74],
  [26, 78],
  [0, 89],
  [18, 90],
  [-10, 102],
  [8, 103],
  [27, 102],
] as const;

// [横の位置, 半径, 出る順]
const BUBBLES = [
  [-118, 5, 3],
  [-96, 8, 0],
  [-82, 4, 6],
  [-58, 6, 2],
  [-34, 10, 5],
  [-12, 4, 1],
  [14, 7, 7],
  [38, 4, 3],
  [56, 9, 0],
  [80, 5, 5],
  [98, 7, 2],
  [116, 4, 6],
] as const;

/**
 * 記事の終わりで、本を抱えて待っているクラゲ。読み進めると下から顔を出し、足は背景と同じ水で揺れる。
 * `isHappy` にすると、こちらを見て笑い、ふわっと浮いて泡を出す
 */
export const ReadingJellyfish: FC<{ isHappy?: boolean }> = ({
  isHappy = false,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const id = useId();
  const glossId = `${id}-gloss`;
  const sheenId = `${id}-sheen`;

  useSway(svgRef);

  return (
    <div aria-hidden="true" className={styles.root} data-happy={isHappy}>
      <svg
        className={styles.scene}
        fill="none"
        ref={svgRef}
        viewBox="-190 -150 380 384"
      >
        <defs>
          <radialGradient cx=".38" cy=".3" id={glossId} r=".8">
            <stop offset="0" stopColor="#f4fffb" />
            <stop offset=".35" stopColor="#b4f0de" />
            <stop offset=".7" stopColor="#58c8b2" />
            <stop offset="1" stopColor="#1c8a7d" />
          </radialGradient>
          <linearGradient id={sheenId} x1=".2" x2=".85" y1="1" y2="0">
            <stop offset="0" stopColor="#e9e36b" stopOpacity=".8" />
            <stop offset=".45" stopColor="#7ee0c3" stopOpacity="0" />
            <stop offset=".75" stopColor="#8ab4f0" stopOpacity="0" />
            <stop offset="1" stopColor="#8a9cf0" stopOpacity=".75" />
          </linearGradient>
        </defs>
        {isHappy &&
          BUBBLES.map(([cx, r, order]) => (
            <circle
              className={styles.bubble}
              cx={cx}
              cy={120}
              key={cx}
              r={r}
              style={{ animationDelay: `${350 + order * 100}ms` }}
            />
          ))}
        <g className={styles.rise}>
          <g className={styles.float}>
            <g className={styles.sparkles}>
              {SPARKLES.map((sparkle) => (
                <circle key={sparkle.cx} {...sparkle} />
              ))}
            </g>
            <g
              stroke={LEG}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="6"
            >
              {LEGS.map((d) => (
                <path d={d} data-give={1.15} key={d} />
              ))}
              {/* 本を抱えているので、足ほどは揺れない */}
              {ARMS.map((d) => (
                <path d={d} data-give={0.45} key={d} />
              ))}
            </g>
            <g
              stroke={LINE}
              strokeLinejoin="round"
              strokeWidth="4"
              transform="rotate(-6 0 92)"
            >
              <path
                d="M-37 66H33a5 5 0 0 1 5 5V122H-32a5 5 0 0 1-5-5Z"
                fill={PAPER}
              />
              <path
                d="M-37 62H33a5 5 0 0 1 5 5V113H-32a5 5 0 0 0-5 5Z"
                fill={COVER}
              />
              <path d="M-25 62V113" strokeWidth="3" />
              <g fill="white" stroke="none">
                {COVER_DOTS.map(([cx, cy]) => (
                  <circle cx={cx} cy={cy} key={`${cx}-${cy}`} r="3" />
                ))}
              </g>
            </g>
            <path d={HEAD} fill={`url(#${glossId})`} />
            <path d={HEAD} fill={`url(#${sheenId})`} />
            <ellipse
              cx="-32"
              cy="-48"
              fill="white"
              opacity=".6"
              rx="20"
              ry="10"
              transform="rotate(-30 -32 -48)"
            />
            <g fill={CHEEK} opacity=".55">
              <ellipse cx="-54" cy="14" rx="9" ry="6" />
              <ellipse cx="54" cy="14" rx="9" ry="6" />
            </g>
            {[-29, 29].map((cx) => (
              <g key={cx}>
                <circle
                  cx={cx}
                  cy="-8"
                  fill="white"
                  r="17"
                  stroke={LINE}
                  strokeWidth="4"
                />
                <circle
                  className={styles.pupil}
                  cx={cx}
                  cy="-8"
                  fill={LINE}
                  r="6"
                />
              </g>
            ))}
            <path
              d={isHappy ? 'M-12 13Q0 30 12 13' : 'M-8 17Q0 22 8 17'}
              stroke={LINE}
              strokeLinecap="round"
              strokeWidth="4"
            />
          </g>
        </g>
      </svg>
    </div>
  );
};
