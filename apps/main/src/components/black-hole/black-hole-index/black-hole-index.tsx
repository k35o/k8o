import { Heading } from '@k8ordo/ui';
import type { FC } from 'react';

import { SectionBoundary } from '@/components/site/error-boundary/error-boundary';

import { ReleaseButton } from '../release-button/release-button';

import styles from './black-hole-index.module.css';

export const BlackHoleIndex: FC = () => (
  <div className={styles.root}>
    <Heading level="h2">Black Hole</Heading>
    <p>
      このサイトにブラックホールを放ちます。近くの文字は曲がって見え、近づきすぎた文字は1字ずつ落ちていきます。ほかのページへ移っても付いてくるので、ブログの一覧のような、文字の多いページへ連れていってみてください。
    </p>
    <SectionBoundary>
      <div>
        <ReleaseButton />
      </div>
    </SectionBoundary>
    <section className={styles.section}>
      <Heading level="h3">遊び方</Heading>
      <ul className={styles.list}>
        <li>
          黒い穴をつかんで投げると、壁で跳ね返りながら滑っていきます。押してつつくか、矢印キーでも動きます。
        </li>
        <li>
          飲み込んだ文字の数だけ重くなり、穴も、曲がる範囲も大きくなります。
        </li>
        <li>
          蒸発させると、飲み込んだ文字は元の場所へ帰ります。穴がいるあいだも、リンクは元の位置で押せます。
        </li>
      </ul>
    </section>
    <section className={styles.section}>
      <Heading level="h3">しくみ</Heading>
      <ul className={styles.list}>
        <li>
          曲がり方は、一般相対論の重力レンズの式どおりです。光は重いもののそばで曲がるので、穴の後ろにあるものは、外側へずれて見えます。ちょうど真後ろのものは輪になって見え、これをアインシュタインリングと呼びます。
        </li>
        <li>
          輪の半径は、質量の平方根に比例します。4倍の文字を飲み込んで、ようやく2倍に近づきます。
        </li>
        <li>
          蒸発は、ホーキング放射に合わせています。軽い穴ほど激しく光を出すので、はじめはゆっくり縮み、最後は一気に消えます。
        </li>
        <li>
          レンズの端の曲がり方と、文字が落ちる速さは本物ではなく、画面で楽しめるように変えています。
        </li>
      </ul>
    </section>
  </div>
);
