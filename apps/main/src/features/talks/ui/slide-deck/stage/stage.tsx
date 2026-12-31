import type { FC, ReactNode } from 'react';

import styles from './stage.module.css';

export const Stage: FC<{
  children: ReactNode;
  flush?: boolean;
}> = ({ children, flush = false }) => (
  <div className={styles.frame}>
    <div className={styles.box} data-flush={flush}>
      {children}
    </div>
  </div>
);
