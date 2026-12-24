import type { ReactNode } from 'react';

import styles from './override-values.module.css';

/* 文字の大きさを100にした座標で描き、M PLUS 2の値（116%と28.8%）をそのまま長さにする */
const ASCENT = 116;
const DESCENT = 28.8;

type Font = 'web' | 'arial' | 'hiragino';

const Width = ({
  font,
  name,
  width,
}: {
  font: Font;
  name: string;
  width: number;
}) => (
  <div className={styles.width}>
    <p className={styles.widthLabel}>
      <span className={styles.name}>{name}</span>
      {width}px
    </p>
    <svg aria-hidden="true" className={styles.ruler} viewBox="-4 0 800 140">
      <text
        className={styles.sample}
        data-font={font}
        fontSize="100"
        textLength={width}
        y="88"
      >
        Weekend Coffee
      </text>
      <path
        className={styles.dimension}
        d={`M0 108v28M${width} 108v28M0 122h${width}`}
      />
    </svg>
  </div>
);

type FontCardProps = {
  font: Font;
  name: string;
  usage: string;
  sample: string;
  sampleWidth: number;
  /* size-adjustで拡大したあとの文字の大きさ */
  size?: number;
  ascent: string;
  descent: string;
};

const FontCard = ({
  font,
  name,
  usage,
  sample,
  sampleWidth,
  size = 100,
  ascent,
  descent,
}: FontCardProps) => (
  <div className={styles.card} data-font={font}>
    <p className={styles.title}>
      <span className={styles.name}>{name}</span>
      <span className={styles.usage}>{usage}</span>
    </p>
    <div className={styles.metrics}>
      <svg
        aria-hidden="true"
        className={styles.bands}
        viewBox={`0 0 ${sampleWidth} ${ASCENT + DESCENT}`}
      >
        <rect className={styles.ascent} height={ASCENT} width={sampleWidth} />
        <rect
          className={styles.descent}
          height={DESCENT}
          width={sampleWidth}
          y={ASCENT}
        />
        <text
          className={styles.sample}
          data-font={font}
          fontSize={size}
          textAnchor="middle"
          x={sampleWidth / 2}
          y={ASCENT}
        >
          {sample}
        </text>
      </svg>
      <p className={styles.values}>
        <span>上{ascent}</span>
        <span>下{descent}</span>
      </p>
    </div>
  </div>
);

const Arrow = ({ children }: { children: string }) => (
  <p className={styles.arrow}>
    <svg aria-hidden="true" className={styles.arrowLine} viewBox="0 0 12 32">
      <path d="M6 1v29M1 25l5 5 5-5" />
    </svg>
    {children}
  </p>
);

export const OverrideValues = (): ReactNode => (
  <figure
    aria-label="Arialとヒラギノ角ゴシックに書く値を、M PLUS 2から求める計算"
    className={styles.root}
  >
    <div className={styles.step}>
      <p className={styles.heading}>
        英数字の幅を比べる（文字の大きさは100px）
      </p>
      <Width font="web" name="M PLUS 2" width={792} />
      <Width font="arial" name="Arial" width={776} />
      <p className={styles.result}>
        792 ÷ 776 = 1.02
        <span className={styles.property}>size-adjust: 102%</span>
      </p>
    </div>
    <div className={styles.step}>
      <p className={styles.heading}>上と下の高さを求める</p>
      <div className={styles.flow}>
        <FontCard
          ascent="116%"
          descent="28.8%"
          font="web"
          name="M PLUS 2"
          usage="Webフォント"
          sample="Ag週末"
          sampleWidth={360}
        />
        <Arrow>1.02で割る</Arrow>
        <Arrow>そのまま</Arrow>
        <FontCard
          ascent="113.7%"
          descent="28.2%"
          font="arial"
          name="Arial"
          usage="英数字"
          sample="Ag"
          sampleWidth={160}
          size={102}
        />
        <FontCard
          ascent="116%"
          descent="28.8%"
          font="hiragino"
          name="ヒラギノ角ゴシック"
          usage="日本語"
          sample="週末"
          sampleWidth={220}
        />
      </div>
    </div>
  </figure>
);
