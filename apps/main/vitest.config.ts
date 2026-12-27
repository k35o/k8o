import { fileURLToPath } from 'node:url';

import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { vrt } from 'storybook-addon-vrt/vitest-plugin';
import { defineConfig } from 'vitest/config';
import type { TestProjectInlineConfiguration } from 'vitest/config';

type StorybookTestOptions = NonNullable<Parameters<typeof storybookTest>[0]>;

type PlaywrightOptions = NonNullable<Parameters<typeof playwright>[0]>;

type StorybookProject = {
  name: string;
  tags?: NonNullable<StorybookTestOptions['tags']>;
  contextOptions?: NonNullable<PlaywrightOptions['contextOptions']>;
  plugins?: NonNullable<TestProjectInlineConfiguration['plugins']>;
  setupFiles?: string[];
};

const storybookProject = ({
  name,
  tags,
  contextOptions,
  plugins = [],
  setupFiles = [],
}: StorybookProject): TestProjectInlineConfiguration => ({
  extends: './.storybook/vite.config.ts',
  plugins: [
    storybookTest({
      storybookScript: 'pnpm storybook --ci',
      configDir: fileURLToPath(new URL('./.storybook', import.meta.url)),
      ...(tags !== undefined && { tags }),
    }),
    ...plugins,
  ],
  publicDir: fileURLToPath(new URL('./.storybook/public', import.meta.url)),
  test: {
    name: { label: name, color: 'blue' },
    browser: {
      enabled: true,
      instances: [{ browser: 'chromium' }],
      provider: playwright({
        // Chromium は一部だけの描き直しに前のタイルを使い回し、図形の縁の画素が変わる。
        // 使い回せるかはタイミング次第で VRT が揺れるので、いつもタイルごと描き直させる
        launchOptions: { args: ['--disable-partial-raster'] },
        contextOptions: { timezoneId: 'JST', ...contextOptions },
      }),
      headless: true,
      screenshotFailures: false,
      // @storybook/addon-vitest 10 は Vitest 5 で Story のビューポートを
      // 設定できないため、Storybook の既定値を明示する
      viewport: { width: 1200, height: 900 },
    },
    isolate: false,
    setupFiles,
  },
});

export default defineConfig({
  test: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
    projects: [
      {
        test: {
          name: { label: 'site test', color: 'cyan' },
          // OG の route がたどる @k8ordo/ui の dist は CSS を import するので、Node に読ませず Vite で変換する
          server: { deps: { inline: ['@k8ordo/ui'] } },
          include: ['src/site/**/*.test.ts'],
          exclude: ['src/site/**/*.browser.test.ts'],
        },
      },
      {
        test: {
          env: { TZ: 'UTC' },
          name: { label: 'features test', color: 'magenta' },
          // vitest は CSS の import を、?raw で読むものまで空の文字にする。動く例の文書に入れる tokens.css は中身ごと確かめる
          css: { include: [/@k8ordo\/ui\/dist\/styles\/tokens\.css\?raw$/u] },
          include: ['src/features/**/*.test.ts'],
        },
      },
      {
        test: {
          name: { label: 'shared test', color: 'green' },
          include: ['src/shared/**/*.test.{ts,tsx}'],
        },
      },
      {
        test: {
          name: { label: 'components test', color: 'white' },
          // 部品の試験がたどる @k8ordo/ui の dist は CSS を import し、@k8ordo/framework の href() は import.meta.env
          // を読むので、Node に読ませず Vite で変換する
          server: { deps: { inline: [/@k8ordo\//u] } },
          include: ['src/components/**/*.test.{ts,tsx}'],
        },
      },
      {
        test: {
          name: { label: 'browser test', color: 'yellow' },
          include: ['src/site/**/*.browser.test.ts'],
        },
      },
      storybookProject({ name: 'storybook', plugins: [vrt()] }),
      // Storybook が Story のテストを回すとき（VITEST_STORYBOOK）は、config dir から付けた名前で
      // project を 1 つ選ぶ。同じ config dir の project が 2 つあると名前が重なって Vitest が
      // 起動しないので、そのときは contrast-more の project を作らない
      ...(process.env['VITEST_STORYBOOK'] === 'true'
        ? []
        : [
            storybookProject({
              name: 'storybook-contrast-more',
              tags: { include: ['contrast-more'] },
              contextOptions: { contrast: 'more' },
              setupFiles: ['./.storybook/contrast-more.setup.ts'],
            }),
          ]),
    ],
  },
});
