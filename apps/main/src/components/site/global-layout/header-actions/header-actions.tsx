import type { FC } from 'react';

import { preparedContactForm } from '@/features/contact/ui/contact-to-me/contact-fields';
import { ContactToMe } from '@/features/contact/ui/contact-to-me/contact-to-me';

import { ErrorBoundary } from '../../error-boundary/error-boundary';
import { ToggleTheme } from '../../toggle-theme/toggle-theme';

import styles from './header-actions.module.css';

export const HeaderActions: FC = () => (
  <div className={styles.root}>
    <ErrorBoundary>
      <ContactToMe prepared={preparedContactForm} />
    </ErrorBoundary>
    <ErrorBoundary>
      <ToggleTheme />
    </ErrorBoundary>
  </div>
);
