import type { BaselineChecks } from '@/features/browser-support/interface/queries';

// CSS.supports を差し替えると部品の CSS の分岐まで変わるので、描画に関わらない getAllRecords を試して外す
export const LACKING_BASELINE_CHECKS: BaselineChecks = {
  features: [
    {
      featureId: 'getallrecords',
      name: 'getAllRecords()',
      support: [
        { browser: 'chrome', version: '141' },
        { browser: 'chrome_android', version: '141' },
        { browser: 'edge', version: '141' },
        { browser: 'firefox', version: '162' },
        { browser: 'firefox_android', version: '162' },
        { browser: 'safari', version: '27.3' },
        { browser: 'safari_ios', version: '27.3' },
      ],
    },
  ],
  recommendedVersions: {
    chrome: '159',
    edge: '159',
    firefox: '162',
    safari: '27.3',
  },
};

// 機能を 1 つ外したブラウザにする。戻り値は後始末で、beforeEach から返す
const lack = (target: object, name: string): (() => void) => {
  const descriptor = Object.getOwnPropertyDescriptor(target, name);
  if (descriptor === undefined) {
    throw new Error(`${name} が無い`);
  }
  Reflect.deleteProperty(target, name);
  return () => {
    Object.defineProperty(target, name, descriptor);
  };
};

export const lackBaseline = (): (() => void) =>
  lack(IDBObjectStore.prototype, 'getAllRecords');

export const lackTemporal = (): (() => void) => lack(globalThis, 'Temporal');

// Chrome 144 以前など
export const lackGetOrInsertComputed = (): (() => void) =>
  lack(Map.prototype, 'getOrInsertComputed');
