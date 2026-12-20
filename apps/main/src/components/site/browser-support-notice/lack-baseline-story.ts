// CSS.supports を差し替えると部品の CSS の分岐まで変わるので、検出する機能のうち描画に関わらない globalPrivacyControl を外す
export const lackBaseline = (): (() => void) => {
  const descriptor = Object.getOwnPropertyDescriptor(
    Navigator.prototype,
    'globalPrivacyControl',
  );
  if (descriptor === undefined) {
    throw new Error('Navigator.prototype.globalPrivacyControl が無い');
  }
  Reflect.deleteProperty(Navigator.prototype, 'globalPrivacyControl');
  return () => {
    Object.defineProperty(
      Navigator.prototype,
      'globalPrivacyControl',
      descriptor,
    );
  };
};
