import type { FC } from 'react';

import styles from './video.module.css';

type Props = {
  src: string;
  caption: string;
  width: number;
  height: number;
};

export const Video: FC<Props> = ({ src, caption, width, height }) => (
  <figure className={styles.figure}>
    <video
      className={styles.video}
      controls
      height={height}
      playsInline
      preload="metadata"
      src={src}
      width={width}
    />
    <figcaption className={styles.caption}>{caption}</figcaption>
  </figure>
);
