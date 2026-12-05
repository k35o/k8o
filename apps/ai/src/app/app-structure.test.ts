import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { cwd } from 'node:process';

import { describe, expect, it } from 'vitest';

const appDir = join(cwd(), 'src/app');

const appFiles = readdirSync(appDir, { recursive: true, encoding: 'utf8' });

const NEXT_FILE_CONVENTIONS = new Set([
  'page',
  'layout',
  'template',
  'loading',
  'error',
  'global-error',
  'not-found',
  'global-not-found',
  'default',
  'forbidden',
  'unauthorized',
  'opengraph-image',
  'twitter-image',
  'icon',
  'apple-icon',
]);

const pages = appFiles
  .filter((file) => basename(file) === 'page.tsx')
  .map((file) => ({
    file,
    source: readFileSync(join(appDir, file), 'utf8'),
  }));

const notFoundPages = pages.filter(({ source }) =>
  /\bnotFound\(\)/u.test(source),
);

const generateMetadataBody = (source: string): string =>
  /^export const generateMetadata = [\s\S]*?^\};$/mu.exec(source)?.[0] ?? '';

const looseComponents = appFiles
  .filter((file) => file.endsWith('.tsx'))
  .filter((file) => !NEXT_FILE_CONVENTIONS.has(basename(file, '.tsx')))
  .filter((file) => !/(^|\/)_(components|providers)\//u.test(file));

describe('src/app の置き方', () => {
  describe('正常系', () => {
    it('.tsx は Next の規約のファイルか、_components・_providers の下に置く', () => {
      expect(looseComponents).toStrictEqual([]);
    });

    // root 以外の not-found は metadata を出せないので、title はページの generateMetadata が返す
    it('notFound() を呼ぶ page は、generateMetadata で「見つかりません」の title を返す', () => {
      expect(
        notFoundPages
          .filter(
            ({ source }) =>
              !generateMetadataBody(source).includes('見つかりません'),
          )
          .map(({ file }) => file),
      ).toStrictEqual([]);
    });

    it('ログイン後の notFound() を呼ぶ page の generateMetadata は、ほかの await より先に verifySession を待つ', () => {
      expect(
        notFoundPages
          .filter(({ file }) => file.startsWith('(authenticated)/'))
          .filter(
            ({ source }) =>
              /\bawait\s+([\w.]+)/u.exec(generateMetadataBody(source))?.[1] !==
              'verifySession',
          )
          .map(({ file }) => file),
      ).toStrictEqual([]);
    });
  });
});
