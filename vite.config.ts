import { fmt, nextjs, test, TEST_GLOBS } from '@k8o/oxc-config';
import { defineConfig } from 'vite-plus';

// 型付き lint の tsrs は、これがないと tsconfig の contentMappers（CSS Modules の型）を動かさず、tsconfig ごと無効とみなす
process.env.TSRS_LINT_RUN_EXTERNAL_CODE ??= '1';

const ignorePatterns = [
  '**/mockServiceWorker.js',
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
    'drizzle は DB パッケージ経由で使う（演算子などは @repo/database/orm か @repo/ai-database/orm）。apps が drizzle-orm を直接持つと DB パッケージの db と別の実体になり、型が噛み合わなくなる。',
};

const claudeProviderImportPattern = {
  group: ['@ai-sdk/anthropic', '@/shared/claude/claude-provider'],
  message:
    'Claude は ai_usages の行を予約してから呼ぶ。予約を通す run-agent.ts・web-tools.ts・generation-stream.ts の外から provider を読まない。',
};

export default defineConfig({
  fmt: {
    ...fmt,
    ignorePatterns,
  },
  lint: {
    extends: [nextjs],
    // リポジトリ固有のカスタムルール（k8o/*）。実装は packages/oxlint-plugin
    jsPlugins: ['@repo/oxlint-plugin'],
    ignorePatterns,
    options: {
      reportUnusedDisableDirectives: 'error',
    },
    settings: {
      next: {
        rootDir: ['apps/ai'],
      },
      react: {
        version: '19.3.0',
      },
    },
    rules: {
      // DB パッケージ（@repo/database・@repo/ai-database）の import 層を強制する
      'k8o/database-import-boundary': 'error',
      // features の層（interface・application・infrastructure）をまたぐ import の向きを強制する
      'k8o/feature-layer-boundary': 'error',
      'k8o/server-action-location': 'error',
      'k8o/require-session-gate': 'error',
      'k8o/application-db-read-only': 'error',
      'k8o/route-content-type': 'error',
      'k8o/describe-groups': 'error',
      'k8o/no-conditional-module-class': 'error',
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
        files: ['apps/ai/src/**'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              patterns: [drizzleImportPattern, claudeProviderImportPattern],
            },
          ],
        },
      },
      {
        files: [
          'apps/ai/src/features/agent/application/run-agent.ts',
          'apps/ai/src/features/agent/application/web-tools.ts',
          'apps/ai/src/features/generation/application/generation-stream.ts',
          'apps/ai/src/shared/claude/**',
          'apps/ai/src/**/*.test.{ts,tsx}',
        ],
        rules: {
          'no-restricted-imports': [
            'error',
            { patterns: [drizzleImportPattern] },
          ],
        },
      },
      {
        files: ['apps/ai/src/app/s/**'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              patterns: [
                drizzleImportPattern,
                claudeProviderImportPattern,
                {
                  group: ['@/features/*/interface/actions'],
                  message:
                    '公開ページは匿名で叩ける URL なので、読み取りだけにして server action を読まない。',
                },
              ],
            },
          ],
        },
      },
      {
        files: ['apps/{main,ai}/src/**/*.tsx'],
        rules: {
          'react/forbid-elements': [
            'error',
            {
              forbid: [
                {
                  element: 'script',
                  message:
                    '遷移でブラウザが作る script は React が innerHTML で組み、Trusted Types の sink を通る。JSON-LD は components/site/json-ld の JsonLd で描く。',
                },
              ],
            },
          ],
        },
      },
      {
        files: [
          'apps/main/src/routes/layout.tsx',
          'apps/main/src/components/site/json-ld/json-ld-script.tsx',
        ],
        rules: {
          'react/forbid-elements': 'off',
        },
      },
      {
        files: ['apps/main/src/content/**'],
        rules: {
          // override は規則の設定を丸ごと置き換えるので、apps/** の drizzle の制限も並べる
          'no-restricted-imports': [
            'error',
            {
              patterns: [
                drizzleImportPattern,
                {
                  group: ['@/**'],
                  message:
                    '記事はアプリの中に依らずに描けるように保つ。@/ を import しない。',
                },
              ],
            },
          ],
        },
      },
      {
        // main は Next ではない。ルートレイアウトが <head> を書き、画像は AVIF に変換してコミットして素の img で描く
        files: ['apps/main/**'],
        rules: {
          '@next/next/no-head-element': 'off',
          '@next/next/no-img-element': 'off',
        },
      },
      {
        files: ['apps/main/src/**/*.tsx'],
        rules: {
          'k8o/img-dimensions': 'error',
        },
      },
      {
        // 共有パッケージと道具と main の scripts は Node が TS のまま読むので、相対 import に拡張子を書く
        files: ['packages/**', 'tools/**', 'apps/main/scripts/**'],
        rules: {
          'import/extensions': ['error', 'always', { ignorePackages: true }],
        },
      },
      { files: [...TEST_GLOBS], ...test },
    ],
  },
  staged: {
    '*.{js,ts,tsx,json,jsonc,css}':
      'vp check --fix --no-error-on-unmatched-pattern',
  },
});
