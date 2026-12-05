import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { cwd } from 'node:process';

import { describe, expect, it } from 'vitest';

const srcDir = join(cwd(), 'src');

const srcFiles = readdirSync(srcDir, { recursive: true, encoding: 'utf8' });

const ownerCandidates = (cssModule: string): string[] => {
  const base = cssModule.replace(/\.module\.css$/u, '');
  return base.endsWith('.stories')
    ? [`${base}.tsx`]
    : [`${base}.tsx`, `${base}.mdx`];
};

const cssModulesReadByRoutes = new Set(
  srcFiles
    .filter((file) => file.startsWith('routes/') && file.endsWith('.tsx'))
    .flatMap((file) =>
      Array.from(
        readFileSync(join(srcDir, file), 'utf8').matchAll(
          /from '(\.[^']+\.module\.css)'/gu,
        ),
        ([, specifier = '']) => join(dirname(file), specifier),
      ),
    ),
);

const misplacedCssModules = srcFiles
  .filter((file) => file.endsWith('.module.css'))
  .filter((file) => !cssModulesReadByRoutes.has(file))
  .filter(
    (file) =>
      !ownerCandidates(file).some((owner) => existsSync(join(srcDir, owner))),
  );

describe('CSS Modules の置き場', () => {
  describe('正常系', () => {
    // routes にはビルドが route のファイルしか置かせないので、route の CSS は components に置いて route から読む
    it('<name>.module.css は同じディレクトリの <name>.tsx（Story の飾りは <name>.stories.tsx、記事は .mdx）の隣に置く', () => {
      expect(misplacedCssModules).toStrictEqual([]);
    });
  });
});
