import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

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
const ORDER = 'k8o(feature-order)';
const IMG = 'k8o(img-dimensions)';
const DESCRIBE = 'k8o(describe-groups)';
const WRITE = 'k8o(application-db-read-only)';
const ROUTE = 'k8o(route-content-type)';
const FOLDER = 'k8o(src-folder-order)';
const MOCK = 'k8o(no-mock-own-code)';
const CONDITIONAL_CLASS = 'k8o(no-conditional-module-class)';

describe('k8o oxlint plugin (oxlint 実行での統合テスト)', () => {
  describe('正常系', () => {
    it('診断は想定した違反だけに限られる', () => {
      const found = diagnostics
        .map((diagnostic) => `${diagnostic.filename} ${diagnostic.code}`)
        .toSorted();
      expect(found).toStrictEqual(
        // 許可された層（features/demo の infrastructure/demo-repository.ts と application/demo.ts）は載らない
        [
          // features の外からの import
          `apps/api/src/entry.ts ${BOUNDARY}`,
          // main からは、infrastructure でも import できない
          `apps/main/src/features/demo/infrastructure/blogs.ts ${BOUNDARY}`,
          // interface からは、型だけの import もできない
          `apps/api/src/features/demo/interface/bad-import.ts ${BOUNDARY}`,
          // features の外からの application の import（型だけ）
          `apps/api/src/feature-import.ts ${LAYER}`,
          // interface から infrastructure への re-export
          `apps/api/src/features/demo/interface/routes.ts ${LAYER}`,
          // 別の feature の infrastructure の動的 import
          `apps/api/src/features/other/application/other.ts ${LAYER}`,
          // 下の feature から上の feature への re-export
          `apps/main/src/features/demo/ui/demo.ts ${ORDER}`,
          // shared から features への re-export
          `apps/main/src/shared/demo.ts ${FOLDER}`,
          // width か height の無い img。spread.tsx は、spread に width と height があるかを決められないので載らない
          `apps/main/src/components/demo/missing-size.tsx ${IMG}`,
          // いちばん外の describe の直下にある、群でない describe
          `apps/api/src/features/demo/application/groups.test.ts ${DESCRIBE}`,
          // application での DB の書き込み
          `apps/api/src/features/demo/application/write-demo.ts ${WRITE}`,
          // DB・application・repository の差し替え。外への通信の demo-source.ts と、ほかのパッケージは載らない
          `apps/api/src/features/demo/interface/mocks.test.ts ${MOCK}`,
          `apps/api/src/features/demo/interface/mocks.test.ts ${MOCK}`,
          `apps/api/src/features/demo/interface/mocks.test.ts ${MOCK}`,
          // Content-Type の無い Response。typed/route.ts は、無いのがエラーの応答だけで、書き出されないので載らない
          `apps/main/src/routes/untyped/route.ts ${ROUTE}`,
          // CSS Modules のクラスを条件で付け外しする className が、三項と cn の && の 2 つある
          `apps/main/src/components/demo/conditional-class.tsx ${CONDITIONAL_CLASS}`,
          `apps/main/src/components/demo/conditional-class.tsx ${CONDITIONAL_CLASS}`,
        ].toSorted(),
      );
    });
  });

  describe('異常系', () => {
    it('main の infrastructure からの k8o の DB の import を検出する', () => {
      const found = diagnosticsFor(
        'apps/main/src/features/demo/infrastructure/blogs.ts',
        BOUNDARY,
      );
      expect(found).toHaveLength(1);
      expect(found[0]?.message).toContain('@repo/api/build-data');
    });

    it('features の外からの application の import を、型だけでも検出する', () => {
      const found = diagnosticsFor('apps/api/src/feature-import.ts', LAYER);
      expect(found).toHaveLength(1);
      expect(found[0]?.message).toContain(
        'features/*/ui と features/*/interface だけ',
      );
    });

    it('interface から infrastructure への re-export を検出する', () => {
      const found = diagnosticsFor(
        'apps/api/src/features/demo/interface/routes.ts',
        LAYER,
      );
      expect(found).toHaveLength(1);
      expect(found[0]?.message).toContain('interface から infrastructure');
    });

    it('別の feature の infrastructure の動的 import を検出する', () => {
      const found = diagnosticsFor(
        'apps/api/src/features/other/application/other.ts',
        LAYER,
      );
      expect(found).toHaveLength(1);
      expect(found[0]?.message).toContain('別の feature の infrastructure');
    });

    it('設定に並べた順で、下の feature から上の feature への re-export を検出する', () => {
      const found = diagnosticsFor(
        'apps/main/src/features/demo/ui/demo.ts',
        ORDER,
      );
      expect(found).toHaveLength(1);
      expect(found[0]?.message).toContain(
        'features/demo から features/upper は読まない',
      );
    });

    it('shared から features への re-export を検出する', () => {
      const found = diagnosticsFor('apps/main/src/shared/demo.ts', FOLDER);
      expect(found).toHaveLength(1);
      expect(found[0]?.message).toContain(
        'src/shared から src/features は読まない',
      );
    });
  });
});
