// 読者が書き換えた js を動かす、別サイトの実行ページ（apps/demo-runner）。サイトの CSP の frame-src もここから作る
export const DEMO_RUNNER_URL = 'https://k8o-demo.vercel.app/';

// 本番の実行ページは k8o.me にだけ応えるので、dev では dev のサーバーが同じページを配る（build-config/demo-runner-dev.ts）
export const DEMO_RUNNER_DEV_PATH = '/__demo-runner';
