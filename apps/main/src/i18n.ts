import { defineLocales } from '@k8ordo/i18n';

/**
 * 呼び出しが集合の登録になる。@k8ordo/ui の組み込み文言はこの集合のロケールで描かれる。
 * framework は、ブラウザでもサーバーの描画でも、どの route の
 * ファイルより先にこのファイルを読む。framework を通らない Storybook は
 * .storybook/preview.tsx が読み込む。
 * export は、framework が生成する .k8ordo/register.gen.ts が型で読む。.k8ordo は git に
 * 入れないので、knip からは使われていないように見える
 * @lintignore
 */
export const locales = defineLocales({
  locales: { ja: { timeZone: 'Asia/Tokyo' } },
});
