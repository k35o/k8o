import type { FC, ReactNode } from 'react';

import styles from './technique-note.module.css';

export const TechniqueNote: FC<{ name: string; children: ReactNode }> = ({
  name,
  children,
}) => (
  <div className={styles.root}>
    <h3 className={styles.name}>{name}</h3>
    {children}
  </div>
);
