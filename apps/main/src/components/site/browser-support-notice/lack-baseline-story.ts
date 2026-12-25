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

export const lackBaseline = (): (() => void) => {
  const descriptor = Object.getOwnPropertyDescriptor(
    IDBObjectStore.prototype,
    'getAllRecords',
  );
  if (descriptor === undefined) {
    throw new Error('IDBObjectStore.prototype.getAllRecords が無い');
  }
  Reflect.deleteProperty(IDBObjectStore.prototype, 'getAllRecords');
  return () => {
    Object.defineProperty(
      IDBObjectStore.prototype,
      'getAllRecords',
      descriptor,
    );
  };
};

// Temporal の無いブラウザにする。戻り値は後始末で、beforeEach から返す
export const lackTemporal = (): (() => void) => {
  const temporal = Object.getOwnPropertyDescriptor(globalThis, 'Temporal');
  if (temporal === undefined) {
    throw new Error('Temporal が無い');
  }
  Reflect.deleteProperty(globalThis, 'Temporal');
  return () => {
    Object.defineProperty(globalThis, 'Temporal', temporal);
  };
};
