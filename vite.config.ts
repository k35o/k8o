import { fmt, react, test, TEST_GLOBS } from '@k8o/oxc-config';
import { defineConfig } from 'vite-plus';

const ignorePatterns = [
  '**/migrations/meta/**',
  '**/public/**',
  '**/*.md',
  '**/*.mdx',
  '.claude/worktrees/**',
  // カスタムルールのテスト用fixture。意図的な違反コードを含む
  'packages/oxlint-plugin/tests/fixtures/**',
];

const drizzleImportPattern = {
  group: ['drizzle-orm', 'drizzle-orm/*'],
  message:
    'drizzle は DB パッケージ経由で使う（演算子などは @repo/database/orm）。apps が drizzle-orm を直接持つと DB パッケージの db と別の実体になり、型が噛み合わなくなる。',
};

export default defineConfig({
  fmt: {
    ...fmt,
    ignorePatterns,
  },
  lint: {
    extends: [react],
    // リポジトリ固有のカスタムルール（k8o/*）。実装は packages/oxlint-plugin
    jsPlugins: ['@repo/oxlint-plugin'],
    ignorePatterns,
    options: {
      reportUnusedDisableDirectives: 'error',
    },
    settings: {
      react: {
        version: '19.3.0',
      },
    },
    rules: {
      // DB パッケージ（@repo/database）の import 層を強制する
      'k8o/database-import-boundary': 'error',
      // features の層（ui・interface・application・infrastructure）をまたぐ import の向きを強制する
      'k8o/feature-layer-boundary': 'error',
      'k8o/application-db-read-only': 'error',
      // src のフォルダを routes → layout → features → components → shared の向きにだけ読ませる
      'k8o/src-folder-order': 'error',
      'k8o/route-content-type': 'error',
      'k8o/describe-groups': 'error',
      'k8o/no-mock-own-code': 'error',
      'k8o/no-conditional-module-class': 'error',
      'react/iframe-missing-sandbox': 'error',
      'typescript/explicit-module-boundary-types': 'error',
    },
    overrides: [
      {
        files: ['**/*.d.ts'],
        rules: {
          'typescript/consistent-indexed-object-style': 'off',
          'typescript/consistent-type-definitions': 'off',
        },
      },
      {
        files: ['apps/**'],
        rules: {
          'no-restricted-imports': [
            'error',
            { patterns: [drizzleImportPattern] },
          ],
        },
      },
      {
        files: ['apps/*/src/features/*/application/**'],
        rules: {
          // override は規則の設定を丸ごと置き換えるので、apps/** の drizzle の制限も並べる
          'no-restricted-imports': [
            'error',
            {
              paths: [
                '@repo/safe-fetch',
                '@repo/og/fetch-og-metadata',
                '@anthropic-ai/sdk',
              ].map((name) => ({
                name,
                message:
                  '外への接続は features/*/infrastructure に置き、application はそれを呼ぶ。',
              })),
              patterns: [drizzleImportPattern],
            },
          ],
        },
      },
      {
        files: ['apps/main/src/features/**'],
        rules: {
          // 上の機能は下の機能を読めて、逆は読めない
          'k8o/feature-order': [
            'error',
            [
              'home',
              'artifacts',
              'activity',
              'tags',
              'blog',
              'talks',
              'browser-support',
              'blog-review',
            ],
          ],
        },
      },
      {
        files: ['apps/main/src/**/*.tsx', 'packages/*/src/**/*.tsx'],
        rules: {
          'k8o/img-dimensions': 'error',
          'react/forbid-elements': [
            'error',
            {
              forbid: [
                {
                  element: 'script',
                  message:
                    '遷移でブラウザが作る script は React が innerHTML で組み、Trusted Types の sink を通る。JSON-LD は components/json-ld の JsonLd で描く。',
                },
                {
                  element: 'iframe',
                  message:
                    '例の iframe は @repo/demo-sandbox が描く。sandbox を付け忘れると、例が画面の origin で動く。',
                },
              ],
            },
          ],
        },
      },
      {
        files: [
          'apps/main/src/routes/layout.tsx',
          'apps/main/src/components/json-ld/json-ld-script.tsx',
          'apps/main/src/features/blog/ui/code-demo/demo-base-style.stories.tsx',
          'packages/demo-sandbox/src/host/iframes.tsx',
        ],
        rules: {
          'react/forbid-elements': 'off',
        },
      },
      {
        // 共有パッケージと道具と main の scripts と api は Node が TS のまま読むので、相対 import に拡張子を書く
        files: [
          'packages/**',
          'tools/**',
          'apps/main/scripts/**',
          'apps/api/**',
        ],
        rules: {
          'import/extensions': ['error', 'always', { ignorePackages: true }],
        },
      },
      {
        // 端末から動かす道具は、結果を標準出力に書く
        files: ['apps/*/scripts/**', 'packages/*/scripts/**', 'tools/**'],
        rules: {
          'no-console': 'off',
        },
      },
      {
        files: [...TEST_GLOBS],
        ...test,
        rules: {
          ...test.rules,
          // 期待を分ける if だけでなく、filter や map の中の && や ?? も警告にする
          'vitest/no-conditional-in-test': 'off',
        },
      },
      {
        // api のテストは、メモリーの DB に行を入れて確かめる
        files: ['apps/api/src/**/*.test.ts', 'apps/api/src/testing/**'],
        rules: {
          'k8o/database-import-boundary': 'off',
          'k8o/application-db-read-only': 'off',
        },
      },
      {
        // すべてのテストの DB を、メモリーの DB にする
        files: ['apps/api/src/testing/setup.ts'],
        rules: {
          'k8o/no-mock-own-code': 'off',
        },
      },
    ],
  },
  staged: {
    '*.{js,ts,tsx,json,jsonc,css}':
      'vp check --fix --no-error-on-unmatched-pattern',
  },
});
