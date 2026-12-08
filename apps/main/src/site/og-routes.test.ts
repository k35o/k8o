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

const pageTitleOf = (pageDir: string): string | undefined =>
  /^\s+title="([^"]+)"$/mu.exec(
    readFileSync(join(routesDir, pageDir, 'page.tsx'), 'utf8'),
  )?.[1];

const ogTitleOf = (pageDir: string): string | undefined =>
  /OgImage\(\{ title: '([^']+)' \}\)/u.exec(
    readFileSync(ogRouteOf(pageDir), 'utf8'),
  )?.[1];

const titleMismatches = pageDirs
  .filter((pageDir) => existsSync(ogRouteOf(pageDir)))
  .map((pageDir) => ({
    pageDir,
    pageTitle: pageTitleOf(pageDir),
    ogTitle: ogTitleOf(pageDir),
  }))
  .filter(
    ({ pageTitle, ogTitle }) =>
      pageTitle !== undefined && pageTitle !== ogTitle,
  );

describe('OG の画像の route', () => {
  describe('正常系', () => {
    it('ページの隣に og.png の route を置く', () => {
      expect(pagesWithoutOgRoute).toStrictEqual([]);
    });

    it('OG の画像の題を、ページの題と同じにする', () => {
      expect(titleMismatches).toStrictEqual([]);
    });
  });
});
