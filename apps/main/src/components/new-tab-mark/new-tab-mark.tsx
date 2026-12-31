import { ExternalLinkIcon } from '@k8ordo/ui/icons';
import type { FC } from 'react';

import { VisuallyHidden } from '../visually-hidden/visually-hidden';

import styles from './new-tab-mark.module.css';

// 新しいタブで開くリンクの、題の後ろに置く印
export const NewTabMark: FC = () => (
  <span className={styles.root}>
    <ExternalLinkIcon size="sm" />
    <VisuallyHidden>（新しいタブで開く）</VisuallyHidden>
  </span>
);
