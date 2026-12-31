import type { CoreBrowser } from '@repo/baseline/core-browsers';

import type { BrowserName } from '@/components/site/brand-icons/browser-logo/browser-logo';
import type { BrowserAvailability } from '@/features/browser-support/interface/queries';

export type BrowserFamily = {
  label: BrowserName;
  supported: boolean;
  version: string | null;
};

// デスクトップ/モバイルを1系統にまとめる。系統が「対応」なのは属する全キーが
// 対応しているとき（全対象ブラウザで使えることを条件とする）。
const FAMILIES: Array<{
  label: BrowserName;
  keys: CoreBrowser[];
  primary: CoreBrowser;
}> = [
  { label: 'Chrome', keys: ['chrome', 'chrome_android'], primary: 'chrome' },
  { label: 'Edge', keys: ['edge'], primary: 'edge' },
  {
    label: 'Firefox',
    keys: ['firefox', 'firefox_android'],
    primary: 'firefox',
  },
  { label: 'Safari', keys: ['safari', 'safari_ios'], primary: 'safari' },
];

export const toBrowserFamilies = (
  support: Array<Pick<BrowserAvailability, 'browser' | 'version'>>,
): BrowserFamily[] => {
  const versions = new Map(support.map((s) => [s.browser, s.version]));
  return FAMILIES.map((family) => {
    const supported = family.keys.every((key) => versions.has(key));
    return {
      label: family.label,
      supported,
      version: supported ? (versions.get(family.primary) ?? null) : null,
    };
  });
};
