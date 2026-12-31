import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { cwd } from 'node:process';

import { describe, expect, it } from 'vitest';

const routesDir = join(cwd(), 'src', 'routes');

const pageDirs = readdirSync(routesDir, { recursive: true, encoding: 'utf8' })
  .filter((file) => file === 'page.tsx' || file.endsWith('/page.tsx'))
  .map((file) => dirname(file));

const pagesSharingOgImage = new Set(['tags/[id]']);

const ogRouteOf = (pageDir: string): string =>
  join(routesDir, pageDir, 'og.png', 'route.ts');

const pagesWithoutOgRoute = pageDirs.filter(
  (pageDir) =>
    !pagesSharingOgImage.has(pageDir) && !existsSync(ogRouteOf(pageDir)),
);

const pageSourceOf = (pageDir: string): string =>
  readFileSync(join(routesDir, pageDir, 'page.tsx'), 'utf8');

const ogSourceOf = (pageDir: string): string =>
  readFileSync(ogRouteOf(pageDir), 'utf8');

const pageDirsWithOgRoute = pageDirs.filter((pageDir) =>
  existsSync(ogRouteOf(pageDir)),
);

const titleMismatches = pageDirsWithOgRoute
  .map((pageDir) => ({
    pageDir,
    pageTitle: /^\s+title="([^"]+)"$/mu.exec(pageSourceOf(pageDir))?.[1],
    ogTitle: /^\s+title:\s+'([^']+)',$/mu.exec(ogSourceOf(pageDir))?.[1],
  }))
  .filter(
    ({ pageTitle, ogTitle }) =>
      pageTitle !== undefined && pageTitle !== ogTitle,
  );

const descriptionMismatches = pageDirsWithOgRoute
  .map((pageDir) => ({
    pageDir,
    firstSentence: /^\s+description="([^。"]+。)/mu.exec(
      pageSourceOf(pageDir),
    )?.[1],
    ogDescription: /^\s+description:\s+'([^']+)',$/mu.exec(
      ogSourceOf(pageDir),
    )?.[1],
  }))
  .filter(
    ({ firstSentence, ogDescription }) =>
      firstSentence !== undefined && firstSentence !== ogDescription,
  );

describe('OG の画像の route', () => {
  describe('正常系', () => {
    it('ページの隣に og.png の route を置く', () => {
      expect(pagesWithoutOgRoute).toStrictEqual([]);
    });

    it('OG の画像の題を、ページの題と同じにする', () => {
      expect(titleMismatches).toStrictEqual([]);
    });

    it('OG の画像の説明文を、ページの説明文の最初の一文にする', () => {
      expect(descriptionMismatches).toStrictEqual([]);
    });
  });
});
