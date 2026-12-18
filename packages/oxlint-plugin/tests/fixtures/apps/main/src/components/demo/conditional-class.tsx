import { cn } from '@/shared/class-name/cn';

import styles from './conditional-class.module.css';

export function ConditionalClass({ active }: { active: boolean }) {
  return (
    <>
      <div className={active ? styles.active : undefined} />
      <div className={cn(styles.root, active && styles.active)} />
      <div className={styles.root} data-active={active} />
      <div className={cn(styles.root, active && 'writing-v')} />
    </>
  );
}
