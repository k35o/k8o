import type { ImportedImage } from '@k8ordo/framework';
import type { HighlightedToken } from '@repo/code-highlight/tokenize';
import type { FC } from 'react';

import styles from './blog-cover-view.module.css';

type Props = {
  cover:
    | { kind: 'code'; lines: ReadonlyArray<readonly HighlightedToken[]> }
    | { kind: 'image'; image: ImportedImage };
};

// 記事のコードか画像を、横 5 : 縦 2 の面に収めて描く。中身は記事の説明の言い換えなので、読み上げには出さない
export const BlogCoverView: FC<Props> = ({ cover }) => {
  if (cover.kind === 'image') {
    const { src, srcSet, width, height } = cover.image;
    return (
      <img
        alt=""
        className={styles.image}
        decoding="async"
        height={height}
        loading="lazy"
        sizes="auto, (width >= 56rem) 29rem, calc(100vw - 4rem)"
        src={src}
        srcSet={srcSet}
        width={width}
      />
    );
  }
  return (
    <div aria-hidden className={styles.code}>
      <pre className={styles.pre}>
        {cover.lines.map((line, lineIndex) => (
          <span className={styles.line} key={`line-${lineIndex.toString()}`}>
            {line.map(({ content, light, dark }, tokenIndex) => (
              <span
                key={`${lineIndex.toString()}-${tokenIndex.toString()}`}
                style={{ color: `light-dark(${light}, ${dark})` }}
              >
                {content}
              </span>
            ))}
          </span>
        ))}
      </pre>
    </div>
  );
};
