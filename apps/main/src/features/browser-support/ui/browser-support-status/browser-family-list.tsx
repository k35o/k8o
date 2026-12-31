import type { FC } from 'react';

import { BrowserLogo } from '@/components/site/brand-icons/browser-logo/browser-logo';
import { VisuallyHidden } from '@/components/site/visually-hidden/visually-hidden';
import type { BrowserAvailability } from '@/features/browser-support/interface/queries';

import { toBrowserFamilies } from './browser-families';

import styles from './browser-family-list.module.css';

export const BrowserFamilyList: FC<{
  support: Array<Pick<BrowserAvailability, 'browser' | 'version'>>;
}> = ({ support }) => (
  <ul className={styles.families}>
    {toBrowserFamilies(support).map((family) => (
      <li
        className={styles.family}
        data-supported={family.supported}
        key={family.label}
      >
        <span className={styles.icon}>
          <BrowserLogo name={family.label} size="sm" />
        </span>
        {/* アイコンには名前が無いので、ブラウザ名は読み上げ用に補う。 */}
        <VisuallyHidden>{family.label}</VisuallyHidden>
        <span className={styles.version}>
          {family.supported ? (family.version ?? '対応') : '未対応'}
        </span>
      </li>
    ))}
  </ul>
);
