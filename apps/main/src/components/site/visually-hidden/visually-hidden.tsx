import type { FC, ReactNode } from 'react';

import styles from './visually-hidden.module.css';

// 画面には出さず、読み上げにだけ伝える
export const VisuallyHidden: FC<{ children: ReactNode }> = ({ children }) => (
  <span className={styles.root}>{children}</span>
);
