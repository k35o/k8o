import type { IconRenderProps } from '@k8ordo/ui/icons';
import type { FC } from 'react';

import {
  BELL,
  LOGO_HEIGHT,
  LOGO_WIDTH,
  logoPaths,
  REST_POSE,
} from './logo-shape';
import type { LogoPose } from './logo-shape';

import styles from './logo.module.css';

export const Logo: FC<Partial<IconRenderProps> & { pose?: LogoPose }> = ({
  pose = REST_POSE,
  ...props
}) => {
  const { k, eight, zero, bell, shade } = logoPaths(pose);
  return (
    <svg
      {...props}
      viewBox={`0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path className={styles.glyph} d={k.join('')} />
      <g transform={`translate(0 ${(-pose.lift).toFixed(1)})`}>
        <g transform={`translate(${BELL.x} ${BELL.y}) rotate(${BELL.tilt})`}>
          <path className={styles.secondary} d={bell} />
          <path className={styles.primary} d={shade} />
        </g>
        {/* 足の根元は、傘の同じ色の面に重ねてつなぐ */}
        <path className={styles.primary} d={eight.join('')} />
        <path className={styles.secondary} d={zero} />
      </g>
    </svg>
  );
};
