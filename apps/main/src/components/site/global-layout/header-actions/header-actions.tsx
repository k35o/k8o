import type { FC } from 'react';

import { preparedContactForm } from '../../contact-to-me/contact-fields';
import { ContactToMe } from '../../contact-to-me/contact-to-me';
import { ErrorBoundary } from '../../error-boundary/error-boundary';
import { ToggleTheme } from '../../toggle-theme/toggle-theme';
import { NotificationsLink } from '../notifications-link/notifications-link';

import styles from './header-actions.module.css';

export const HeaderActions: FC = () => (
  <div className={styles.root}>
    <ErrorBoundary>
      <ContactToMe prepared={preparedContactForm} />
    </ErrorBoundary>
    <ErrorBoundary>
      <NotificationsLink />
    </ErrorBoundary>
    <ErrorBoundary>
      <ToggleTheme />
    </ErrorBoundary>
  </div>
);
