import type { FC } from 'react';

import { ChromeIcon } from '@/components/site/brand-icons/chrome-icon';
import { EdgeIcon } from '@/components/site/brand-icons/edge-icon';
import { FirefoxIcon } from '@/components/site/brand-icons/firefox-icon';
import { SafariIcon } from '@/components/site/brand-icons/safari-icon';
import type { BrowserAvailability } from '@/features/browser-support/interface/queries';

import { toBrowserFamilies } from './browser-families';

import styles from './browser-family-list.module.css';

const FAMILY_ICON: Record<string, typeof ChromeIcon> = {
  Chrome: ChromeIcon,
  Edge: EdgeIcon,
  Firefox: FirefoxIcon,
  Safari: SafariIcon,
};

export const BrowserFamilyList: FC<{
  support: Array<Pick<BrowserAvailability, 'browser' | 'version'>>;
}> = ({ support }) => (
  <ul className={styles.families}>
    {toBrowserFamilies(support).map((family) => {
      const Icon = FAMILY_ICON[family.label];
      return (
        <li
          className={styles.family}
          data-supported={family.supported}
          key={family.label}
        >
          {Icon && (
            <span className={styles.icon}>
              <Icon size="sm" />
            </span>
          )}
          {/* アイコンには名前が無いので、ブラウザ名は読み上げ用に補う。 */}
          <span className={styles.srOnly}>{family.label}</span>
          <span className={styles.version}>
            {family.supported ? (family.version ?? '対応') : '未対応'}
          </span>
        </li>
      );
    })}
  </ul>
);
