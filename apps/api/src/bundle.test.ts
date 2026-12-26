import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const apiDir = join(import.meta.dirname, '..');
// apps/api の中で動かすと、束ね損ねたパッケージも node_modules から読めてしまう。
// Vercel の関数と同じく、dist と hono だけがある場所で動かす
const functionDir = mkdtempSync(join(tmpdir(), 'k8o-api-'));

describe('デプロイする dist', () => {
  beforeAll(() => {
    mkdirSync(join(functionDir, 'node_modules'));
    symlinkSync(
      join(apiDir, 'node_modules/hono'),
      join(functionDir, 'node_modules/hono'),
    );
    execFileSync(
      join(apiDir, 'node_modules/.bin/vp'),
      ['pack', '--out-dir', join(functionDir, 'dist')],
      { cwd: apiDir, stdio: 'pipe' },
    );
  }, 60_000);

  afterAll(() => {
    rmSync(functionDir, { recursive: true });
  });

  describe('正常系', () => {
    it('Vercel が入口を探す手がかりにする hono の import が、index.mjs にある', () => {
      const code = readFileSync(join(functionDir, 'dist/index.mjs'), 'utf8');
      const imported = [...code.matchAll(/ from "([^"]+)";$/gmu)].map(
        ([, specifier]) => specifier,
      );

      expect(imported).toContain('hono');
    });

    it('dist と hono だけで立ち上がり、要求に答える', () => {
      const body = execFileSync(
        process.execPath,
        [
          '--input-type=module',
          '--eval',
          `const { default: app } = await import('./dist/index.mjs');
           const response = await app.request('/none');
           console.log(await response.text());`,
        ],
        {
          cwd: functionDir,
          encoding: 'utf8',
          env: { K8O_TURSO_DATABASE_URL: 'http://127.0.0.1:1' },
        },
      );

      expect(body).toBe('{"ok":false,"error":"not_found"}\n');
    });
  });
});
