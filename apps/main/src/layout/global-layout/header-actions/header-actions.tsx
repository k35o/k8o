import type { FC } from 'react';

import { ErrorBoundary } from '@/components/site/error-boundary/error-boundary';
import { preparedContactForm } from '@/features/contact/ui/contact-to-me/contact-fields';
import { ContactToMe } from '@/features/contact/ui/contact-to-me/contact-to-me';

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
