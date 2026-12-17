import { defineLocales } from '@k8ordo/i18n';

// 呼び出しが集合の登録になる。@k8ordo/ui の組み込み文言はこの集合のロケールで描かれるので、
// サーバーの描画とブラウザの両方で読み込む
defineLocales({ locales: { ja: { timeZone: 'Asia/Tokyo' } } });
