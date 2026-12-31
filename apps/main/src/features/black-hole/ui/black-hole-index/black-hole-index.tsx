import { Heading } from '@k8ordo/ui';
import type { MDXContent } from 'mdx/types';
import type { FC, PropsWithChildren } from 'react';

import { SectionBoundary } from '@/components/site/error-boundary/error-boundary';
import { MdxContent } from '@/components/site/mdx-base/mdx-base';

import { ReleaseButton } from '../release-button/release-button';

import styles from './black-hole-index.module.css';

const mechanicsComponents = {
  h2: ({ children }: PropsWithChildren) => (
    <div className={styles.heading}>
      <Heading level="h3">{children}</Heading>
    </div>
  ),
};

export const BlackHoleIndex: FC<{ Mechanics: MDXContent }> = ({
  Mechanics,
}) => (
  <div className={styles.root}>
    <Heading level="h2">Black Hole</Heading>
    <p>
      このサイトにブラックホールを放ちます。近くの文字は曲がって見え、近づきすぎた文字は1字ずつ飲み込まれます。ほかのページへ移っても付いてくるので、ブログの一覧のような、文字の多いページへ連れていってみてください。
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
    <div>
      <MdxContent Content={Mechanics} components={mechanicsComponents} />
    </div>
  </div>
);
