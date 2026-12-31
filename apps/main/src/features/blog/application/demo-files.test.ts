import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { readArticle } from '@repo/blog/article';
import { readDemos } from '@repo/blog/demos';
import { listArticleSlugs } from '@repo/blog/path';
import { describe, expect, it } from 'vitest';

const SITE_FILE_URL_PATTERN =
  /(?:src|href)=["']?(\/[^"'\s>]+)|url\(\s*["']?(\/[^"')\s]+)|["'`](\/[\w./-]+\.[a-z\d]+)["'`]/gu;

const publicDir = join(cwd(), 'public');

const misplacedDemoFiles = async (slug: string): Promise<string[]> =>
  readDemos((await readArticle(slug)).tree)
    .flatMap((demo) =>
      Array.from(
        [demo.html, demo.css, demo.js, demo.tsx]
          .join('\n')
          .matchAll(SITE_FILE_URL_PATTERN),
        ([, attribute, cssUrl, literal]) =>
          (attribute ?? cssUrl ?? literal ?? '').replace(/[?#].*$/u, ''),
      ),
    )
    .filter((url) => !url.startsWith('//'))
    .filter(
      (url) =>
        !existsSync(join(publicDir, url)) || !url.startsWith(`/demos/${slug}/`),
    );

describe('記事の動く例が読むファイル', () => {
  describe('正常系', () => {
    it.each(listArticleSlugs())(
      '%s の動く例が読むサイトのファイルは、public/demos の、記事の slug のディレクトリに置く（ほかは例の CSP が止める）',
      async (slug) => {
        await expect(misplacedDemoFiles(slug)).resolves.toStrictEqual([]);
      },
    );
  });
});
