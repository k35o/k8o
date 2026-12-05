import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

import { describe, expect, test } from 'vitest';

const fixturesDir = resolve(import.meta.dirname, 'fixtures');

// vite-plus が依存として持つ oxlint 本体を、vite-plus のパッケージから辿って解決する
const resolveOxlintBin = (): string => {
  const requireHere = createRequire(import.meta.url);
  const vitePlusDir = dirname(requireHere.resolve('vite-plus/package.json'));
  const requireFromVitePlus = createRequire(join(vitePlusDir, 'package.json'));
  const oxlintMain = requireFromVitePlus.resolve('oxlint');
  return join(dirname(dirname(oxlintMain)), 'bin', 'oxlint');
};

const runOxlint = (): string => {
  try {
    return execFileSync(
      process.execPath,
      [resolveOxlintBin(), '-c', 'oxlint.config.ts', '--format', 'json', '.'],
      {
        cwd: fixturesDir,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
  } catch (error) {
    // oxlint は違反があると非0で終了するが、診断JSONはstdoutに出ている
    if (
      typeof error === 'object' &&
      error !== null &&
      'stdout' in error &&
      typeof error.stdout === 'string'
    ) {
      return error.stdout;
    }
    throw error;
  }
};

type Diagnostic = {
  message: string;
  code: string;
  filename: string;
};

const lintFixtures = (): Diagnostic[] => {
  const { diagnostics } = JSON.parse(runOxlint()) as {
    diagnostics: Diagnostic[];
  };
  return diagnostics;
};

const diagnostics = lintFixtures();

const diagnosticsFor = (filename: string, code: string): Diagnostic[] =>
  diagnostics.filter(
    (diagnostic) =>
      diagnostic.filename === filename && diagnostic.code === code,
  );

const BOUNDARY = 'k8o(database-import-boundary)';
const LAYER = 'k8o(feature-layer-boundary)';
const SERVER_ACTION = 'k8o(server-action-location)';
const IMG = 'k8o(img-dimensions)';
const DESCRIBE = 'k8o(describe-groups)';
const GATE = 'k8o(require-session-gate)';
const WRITE = 'k8o(application-db-read-only)';
const ROUTE = 'k8o(route-content-type)';
const CONDITIONAL_CLASS = 'k8o(no-conditional-module-class)';

describe('k8o oxlint plugin (oxlint 実行での統合テスト)', () => {
  describe('正常系', () => {
    test('許可された層には診断が出ない', () => {
      const cleanFiles = [
        'apps/ai/src/features/demo/infrastructure/demo-repository.ts',
        'apps/api/src/features/demo/application/demo.ts',
        'apps/ai/src/features/demo/interface/actions.ts',
      ];
      for (const file of cleanFiles) {
        expect(
          diagnostics.filter((diagnostic) => diagnostic.filename === file),
        ).toStrictEqual([]);
      }
    });

    test('診断は想定した違反だけに限られる', () => {
      const found = diagnostics
        .map((diagnostic) => `${diagnostic.filename} ${diagnostic.code}`)
        .toSorted();
      expect(found).toStrictEqual(
        [
          `apps/ai/src/app/page.tsx ${BOUNDARY}`,
          `apps/main/src/features/demo/infrastructure/blogs.ts ${BOUNDARY}`,
          `apps/ai/src/features/demo/interface/bad-import.ts ${BOUNDARY}`,
          `apps/ai/src/shared/auth/session.ts ${BOUNDARY}`,
          `apps/ai/src/app/feature-import.tsx ${LAYER}`,
          `apps/api/src/features/demo/interface/routes.ts ${LAYER}`,
          `apps/api/src/features/other/application/other.ts ${LAYER}`,
          `apps/ai/src/features/demo/application/action.ts ${SERVER_ACTION}`,
          `apps/ai/src/app/inline-action.tsx ${SERVER_ACTION}`,
          `apps/main/src/components/demo/missing-size.tsx ${IMG}`,
          `apps/api/src/features/demo/application/groups.test.ts ${DESCRIBE}`,
          `apps/ai/src/features/demo/interface/ungated-actions.ts ${GATE}`,
          `apps/ai/src/features/demo/interface/handlers.ts ${GATE}`,
          `apps/api/src/features/demo/application/write-demo.ts ${WRITE}`,
          `apps/main/src/routes/untyped/route.ts ${ROUTE}`,
          `apps/main/src/components/demo/conditional-class.tsx ${CONDITIONAL_CLASS}`,
          `apps/main/src/components/demo/conditional-class.tsx ${CONDITIONAL_CLASS}`,
        ].toSorted(),
      );
    });
  });

  describe('異常系', () => {
    test('app/ からの import を検出する', () => {
      expect(diagnosticsFor('apps/ai/src/app/page.tsx', BOUNDARY)).toHaveLength(
        1,
      );
    });

    test('main の infrastructure からの k8o の DB の import を検出する', () => {
      const found = diagnosticsFor(
        'apps/main/src/features/demo/infrastructure/blogs.ts',
        BOUNDARY,
      );
      expect(found).toHaveLength(1);
      expect(found[0]?.message).toContain('@repo/api/build-data');
    });

    test('interface からの型だけの import も検出する', () => {
      expect(
        diagnosticsFor(
          'apps/ai/src/features/demo/interface/bad-import.ts',
          BOUNDARY,
        ),
      ).toHaveLength(1);
    });

    test('shared/auth では auth 以外のサブパスを検出する', () => {
      const found = diagnosticsFor(
        'apps/ai/src/shared/auth/session.ts',
        BOUNDARY,
      );
      expect(found).toHaveLength(1);
      expect(found[0]?.message).toContain("'@repo/ai-database/auth' だけ");
    });

    test('features の外からの application の import を、型だけでも検出する', () => {
      const found = diagnosticsFor('apps/ai/src/app/feature-import.tsx', LAYER);
      expect(found).toHaveLength(1);
      expect(found[0]?.message).toContain('features/*/interface だけ');
    });

    test('interface から infrastructure への re-export を検出する', () => {
      const found = diagnosticsFor(
        'apps/api/src/features/demo/interface/routes.ts',
        LAYER,
      );
      expect(found).toHaveLength(1);
      expect(found[0]?.message).toContain('interface から infrastructure');
    });

    test('別の feature の infrastructure の動的 import を検出する', () => {
      const found = diagnosticsFor(
        'apps/api/src/features/other/application/other.ts',
        LAYER,
      );
      expect(found).toHaveLength(1);
      expect(found[0]?.message).toContain('別の feature の infrastructure');
    });

    test('features/*/interface の外のファイルの use server を検出する', () => {
      expect(
        diagnosticsFor(
          'apps/ai/src/features/demo/application/action.ts',
          SERVER_ACTION,
        ),
      ).toHaveLength(1);
    });

    test('部品の中の関数に書いた use server も検出する', () => {
      expect(
        diagnosticsFor('apps/ai/src/app/inline-action.tsx', SERVER_ACTION),
      ).toHaveLength(1);
    });

    test('いちばん外の describe の直下にある、群でない describe を検出する', () => {
      expect(
        diagnosticsFor(
          'apps/api/src/features/demo/application/groups.test.ts',
          DESCRIBE,
        ),
      ).toHaveLength(1);
    });

    test('getAllowedSession を呼ばない Server Action と handle* を検出する', () => {
      expect([
        ...diagnosticsFor(
          'apps/ai/src/features/demo/interface/ungated-actions.ts',
          GATE,
        ),
        ...diagnosticsFor(
          'apps/ai/src/features/demo/interface/handlers.ts',
          GATE,
        ),
      ]).toHaveLength(2);
    });

    test('application での DB の書き込みを検出する', () => {
      expect(
        diagnosticsFor(
          'apps/api/src/features/demo/application/write-demo.ts',
          WRITE,
        ),
      ).toHaveLength(1);
    });

    test('Content-Type の無い route.ts の Response を検出する', () => {
      expect(
        diagnosticsFor('apps/main/src/routes/untyped/route.ts', ROUTE),
      ).toHaveLength(1);
    });

    test('CSS Modules のクラスを条件で付け外しする className を検出する', () => {
      expect(
        diagnosticsFor(
          'apps/main/src/components/demo/conditional-class.tsx',
          CONDITIONAL_CLASS,
        ),
      ).toHaveLength(2);
    });

    test('width か height の無い img を検出する', () => {
      expect(
        diagnosticsFor('apps/main/src/components/demo/missing-size.tsx', IMG),
      ).toHaveLength(1);
    });
  });

  describe('エッジケース', () => {
    test('エラーの応答は書き出されないので、Content-Type が無くても検出しない', () => {
      expect(
        diagnosticsFor('apps/main/src/routes/typed/route.ts', ROUTE),
      ).toStrictEqual([]);
    });

    test('spread で属性を渡す img は、width と height を書いたかを決められないので検出しない', () => {
      expect(
        diagnosticsFor('apps/main/src/components/demo/spread.tsx', IMG),
      ).toStrictEqual([]);
    });
  });
});
