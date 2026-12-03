// Service Worker を登録するときの Trusted Types の policy。頭の CSP の trusted-types はこの名前を許す
export const SERVICE_WORKER_TRUSTED_TYPES_POLICY = 'k8o-service-worker';

let policy: TrustedTypePolicy | undefined;

// policy はこのモジュールの外へ出さず、サイトの /sw.js にだけ使う。policy はブラウザでしか作れず、
// 同じ名前で二度作ると違反になるので、初めて使うときに一度だけ作る
export const serviceWorkerScriptURL = (): TrustedScriptURL => {
  policy ??= window.trustedTypes.createPolicy(
    SERVICE_WORKER_TRUSTED_TYPES_POLICY,
    { createScriptURL: (input) => input },
  );
  return policy.createScriptURL('/sw.js');
};
