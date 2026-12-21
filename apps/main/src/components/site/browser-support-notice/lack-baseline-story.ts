import type { BaselineChecks } from '@/features/browser-support/interface/queries';

// CSS.supports を差し替えると部品の CSS の分岐まで変わるので、描画に関わらない getAllRecords を試して外す
export const LACKING_BASELINE_CHECKS: BaselineChecks = {
  probeIds: ['getallrecords'],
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
