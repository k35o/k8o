import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import subsetFont from 'subset-font';
import { describe, expect, it } from 'vitest';

import { cutWoff2, writeSiteFonts } from './site-fonts';
import type { CutFont } from './site-fonts';

const FONT = 'apps/main/src/styles/fonts/m-plus-2.ttf';
const ARTICLE = 'apps/main/src/content/blog/zstd/article.mdx';

const printRequest: CutFont = (font, { characters, weight }) =>
  Promise.resolve(
    Buffer.from(
      `元${font.toString()} 太さ${weight.toString()} 字${characters}`,
    ),
  );

type Site = {
  outDir: string;
  writeText: (path: string, text: string) => Promise<void>;
  write: () => Promise<void>;
  read: (name: string) => Promise<string>;
};

const setUp = async (texts: Record<string, string> = {}): Promise<Site> => {
  const rootDir = await mkdtemp(join(tmpdir(), 'site-fonts-'));
  const outDir = join(rootDir, 'apps/main/src/styles/fonts/generated');
  const writeText = async (path: string, text: string): Promise<void> => {
    await mkdir(dirname(join(rootDir, path)), { recursive: true });
    await writeFile(join(rootDir, path), text);
  };
  await Promise.all(
    Object.entries({ [FONT]: 'v1', ...texts }).map(([path, text]) =>
      writeText(path, text),
    ),
  );
  return {
    outDir,
    writeText,
    write: () => writeSiteFonts(rootDir, printRequest),
    read: (name) => readFile(join(outDir, name), 'utf8'),
  };
};

describe('writeSiteFonts', () => {
  describe('正常系', () => {
    it.each([
      ARTICLE,
      'apps/main/src/routes/page.tsx',
      'apps/main/src/features/talks.ts',
      'apps/main/src/components/mark.css',
      'apps/main/src/shared/link-card-metadata.json',
      'packages/database/migrations/0005_talks.sql',
      'apps/main/public/talks/tskaigi-2025/deck.json',
    ])('%s に書いた字を site に入れる', async (path) => {
      const { write, read } = await setUp({ [path]: '閾' });

      await write();

      await expect(read('site-450.woff2')).resolves.toContain('閾');
    });

    it('消した漢字のクイズの字は site に入れない', async () => {
      const { write, read } = await setUp({
        'packages/database/migrations/0002_quizzes.sql': '亜',
      });

      await write();

      await expect(read('site-450.woff2')).resolves.not.toContain('亜');
    });

    it.each(['é', '›', '。', 'あ', 'ア', '─'])(
      'かなとよく使う記号は、ソースに無くても site に入れる: %s',
      async (character) => {
        const { write, read } = await setUp();

        await write();

        await expect(read('site-450.woff2')).resolves.toContain(character);
      },
    );

    it.each(['A', 'z', '@', '’', '—'])(
      '英数字と英文の記号は latin に入れて、site には入れない: %s',
      async (character) => {
        const { write, read } = await setUp({ [ARTICLE]: character });

        await write();

        await expect(read('latin-450.woff2')).resolves.toContain(character);
        await expect(read('site-450.woff2')).resolves.not.toContain(character);
      },
    );

    it('第 1 水準の漢字だけを kanji に入れる', async () => {
      const { write, read } = await setUp({ [ARTICLE]: '閾' });

      await write();

      const kanji = await read('kanji-450.woff2');
      expect(kanji).toContain('亜');
      expect(kanji).toContain('腕');
      expect(kanji).not.toContain('弌');
      expect(kanji).not.toContain('閾');
    });

    it.each(['latin', 'site', 'kanji'])(
      '%s を、太さ 450 と 700 に分ける',
      async (name) => {
        const { write, read } = await setUp();

        await write();

        await expect(read(`${name}-450.woff2`)).resolves.toContain('太さ450');
        await expect(read(`${name}-700.woff2`)).resolves.toContain('太さ700');
      },
    );

    it('globals.css が読むファイルを、過不足なく切り出す', async () => {
      const css = await readFile(
        join(import.meta.dirname, '../styles/globals.css'),
        'utf8',
      );
      const { outDir, write } = await setUp();

      await write();

      const written = await readdir(outDir);
      expect(
        written.filter((name) => name.endsWith('.woff2')).toSorted(),
      ).toStrictEqual(css.match(/(?<=fonts\/generated\/)[^']+/gu)?.toSorted());
    });
  });

  describe('エッジケース', () => {
    it('字が増えなければ、前に切り出したファイルを使う', async () => {
      const { outDir, writeText, write, read } = await setUp({
        [ARTICLE]: '閾値',
      });
      await write();
      await writeFile(join(outDir, 'site-450.woff2'), '前に切り出したもの');
      await writeText(ARTICLE, '値と閾');

      await write();

      await expect(read('site-450.woff2')).resolves.toBe('前に切り出したもの');
    });

    it('字が増えたら、site だけを切り出し直す', async () => {
      const { outDir, writeText, write, read } = await setUp();
      await write();
      await writeFile(join(outDir, 'latin-450.woff2'), '前に切り出したもの');
      await writeFile(join(outDir, 'kanji-450.woff2'), '前に切り出したもの');
      await writeText(ARTICLE, '閾');

      await write();

      await expect(read('site-450.woff2')).resolves.toContain('閾');
      await expect(read('latin-450.woff2')).resolves.toBe('前に切り出したもの');
      await expect(read('kanji-450.woff2')).resolves.toBe('前に切り出したもの');
    });

    it('元のフォントを差し替えたら、すべて切り出し直す', async () => {
      const { writeText, write, read } = await setUp();
      await write();
      await writeText(FONT, 'v2');

      await write();

      await expect(read('latin-450.woff2')).resolves.toContain('元v2');
      await expect(read('site-450.woff2')).resolves.toContain('元v2');
      await expect(read('kanji-450.woff2')).resolves.toContain('元v2');
    });

    it('切り出したファイルが消えていたら、切り出し直す', async () => {
      const { outDir, write, read } = await setUp({ [ARTICLE]: '閾' });
      await write();
      await rm(join(outDir, 'site-450.woff2'));

      await write();

      await expect(read('site-450.woff2')).resolves.toContain('閾');
    });
  });
});

describe('cutWoff2', () => {
  const readFont = (): Promise<Buffer> =>
    readFile(join(import.meta.dirname, '../styles/fonts/m-plus-2.ttf'));

  describe('正常系', () => {
    it('頼んだ字だけの woff2 を切り出す', async () => {
      const font = await readFont();

      const cut = await cutWoff2(font, { characters: 'あ', weight: 450 });

      const empty = await cutWoff2(font, { characters: '', weight: 450 });
      expect(cut.toString('latin1', 0, 4)).toBe('wOF2');
      expect(cut.byteLength).toBeGreaterThan(empty.byteLength);
      expect(cut.byteLength).toBeLessThan(5000);
    });

    it('頼んだ太さの字形にする', async () => {
      const font = await readFont();

      const regular = await cutWoff2(font, { characters: 'あ', weight: 450 });
      const bold = await cutWoff2(font, { characters: 'あ', weight: 700 });

      expect(regular).not.toStrictEqual(bold);
    });

    it('配るフォントにもライセンスの記載を残す', async () => {
      const cut = await cutWoff2(await readFont(), {
        characters: 'あ',
        weight: 450,
      });

      const uncompressed = await subsetFont(cut, 'あ', {
        targetFormat: 'sfnt',
        preserveNameIds: [13],
      });
      expect(new TextDecoder('utf-16be').decode(uncompressed)).toContain(
        'SIL Open Font License',
      );
    });
  });
});
