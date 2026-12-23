import { Heading } from '@k8ordo/ui';
import type { CoreBrowser } from '@repo/baseline/core-browsers';
import type { FC } from 'react';

import { ChromeIcon } from '@/components/site/brand-icons/chrome-icon';
import { EdgeIcon } from '@/components/site/brand-icons/edge-icon';
import { FirefoxIcon } from '@/components/site/brand-icons/firefox-icon';
import { Logo } from '@/components/site/brand-icons/logo';
import { SafariIcon } from '@/components/site/brand-icons/safari-icon';
import { BrowserFamilyList } from '@/components/site/browser-support-status/browser-family-list';
import { Background } from '@/components/site/global-layout/background/background';
import {
  minVersionsFor,
  supportsBaseline,
} from '@/features/browser-support/interface/baseline-support';
import type { BaselineCheckFeature } from '@/features/browser-support/interface/queries';

import styles from './unsupported-browser-screen.module.css';

const BROWSERS: Array<{
  browser: CoreBrowser;
  label: string;
  Icon: typeof ChromeIcon;
}> = [
  { browser: 'safari', label: 'Safari', Icon: SafariIcon },
  { browser: 'chrome', label: 'Chrome', Icon: ChromeIcon },
  { browser: 'edge', label: 'Edge', Icon: EdgeIcon },
  { browser: 'firefox', label: 'Firefox', Icon: FirefoxIcon },
];

export const UnsupportedBrowserScreen: FC<{
  error: unknown;
  features: BaselineCheckFeature[];
}> = ({ error, features }) => {
  const missingFeatures = features.filter(
    ({ featureId }) => !supportsBaseline([featureId]),
  );
  const minVersions = minVersionsFor(missingFeatures);

  return (
    <div className={styles.root}>
      <Background />
      <title>お使いのブラウザでは表示できません | k8o</title>
      <header className={styles.header}>
        <div aria-hidden="true" className={styles.logo}>
          <Logo />
        </div>
        <div className={styles.title}>
          <Heading level="h1">
            お使いのブラウザでは
            <wbr />
            表示できません
          </Heading>
        </div>
        <p className={styles.description}>
          ブラウザに入ったばかりの機能を使っているサイトです。次のバージョンに更新すると見られます。
        </p>
      </header>
      <ul className={styles.browsers}>
        {BROWSERS.map(({ browser, label, Icon }) => (
          <li className={styles.browser} key={browser}>
            <span className={styles.browserIcon}>
              <Icon size="lg" />
            </span>
            <div>
              <p className={styles.browserName}>{label}</p>
              <p className={styles.browserVersion}>
                {minVersions[browser]}
                <span className={styles.since}> 以降</span>
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className={styles.note}>
        iPhone と iPad の Safari は、OS を更新すると新しくなります。
      </p>
      <section className={styles.missing}>
        <Heading level="h2">使えなかった機能</Heading>
        <ul className={styles.features}>
          {missingFeatures.map(({ featureId, name, support }) => (
            <li className={styles.feature} key={featureId}>
              <p className={styles.featureName}>{name}</p>
              <BrowserFamilyList support={support} />
            </li>
          ))}
        </ul>
      </section>
      <code className={styles.detail}>{String(error)}</code>
    </div>
  );
};
