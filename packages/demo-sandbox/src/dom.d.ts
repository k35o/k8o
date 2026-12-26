// TypeScript 7 の DOM の型に Trusted Types の policy が無いので補う。使う側のアプリの型検査には入らないので、アプリも自分の
// 型の宣言に同じものを持つ
type TrustedTypePolicy = {
  createHTML: (input: string) => TrustedHTML;
};

interface Window {
  readonly trustedTypes: {
    createPolicy: (
      policyName: string,
      policyOptions: { createHTML: (input: string) => string },
    ) => TrustedTypePolicy;
  };
}
