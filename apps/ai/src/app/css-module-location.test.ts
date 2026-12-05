import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { describe, expect, it } from 'vitest';

const srcDir = join(cwd(), 'src');

const misplacedCssModules = readdirSync(srcDir, {
  recursive: true,
  encoding: 'utf8',
})
  .filter((file) => file.endsWith('.module.css'))
  .filter(
    (file) =>
      !existsSync(join(srcDir, file.replace(/\.module\.css$/u, '.tsx'))),
  );

describe('CSS Modules の置き場', () => {
  describe('正常系', () => {
    it('<name>.module.css は同じディレクトリの <name>.tsx（Story の飾りは <name>.stories.tsx）の隣に置く', () => {
      expect(misplacedCssModules).toStrictEqual([]);
    });
  });
});
