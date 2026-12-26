import type { ImportedImage } from '@k8ordo/framework';
import type { FC } from 'react';

import styles from './image.module.css';

// 本文の列の幅（global-layout と blog-layout の余白を引いたもの）。sizes の auto を読まないブラウザと、
// lazy でない画像が使う
const COLUMN_SIZES =
  '(width >= 80rem) 59rem, (width >= 40rem) calc(100vw - 7rem), calc(100vw - 4rem)';

type Props = {
  // ?img を付けて import した画像
  src: ImportedImage;
  alt: string;
  // 画像の実寸より小さく描くときの幅
  width?: number;
  loading?: 'eager' | 'lazy';
};

export const Image: FC<Props> = ({
  src: { src, srcSet, width: ownWidth, height: ownHeight },
  alt,
  width = ownWidth,
  loading = 'lazy',
}) => (
  <figure className={styles.figure}>
    <img
      alt={alt}
      className={styles.image}
      decoding="async"
      height={Math.round((width * ownHeight) / ownWidth)}
      loading={loading}
      sizes={
        srcSet === undefined
          ? undefined
          : loading === 'lazy'
            ? `auto, ${COLUMN_SIZES}`
            : COLUMN_SIZES
      }
      src={src}
      srcSet={srcSet}
      width={width}
    />
    {alt !== '' && (
      <figcaption
        // alt と同じ文を読み上げで二重にしない
        aria-hidden
        className={styles.caption}
      >
        {alt}
      </figcaption>
    )}
  </figure>
);

export const FloatImage: FC<Props> = (props) => (
  <div className={styles.float}>
    <Image {...props} />
  </div>
);
