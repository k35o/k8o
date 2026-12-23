import { createHash, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { glob, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import subsetFont from 'subset-font';
import type { Plugin } from 'vite';

const FONT_WEIGHTS = [450, 700];

type Cut = { characters: string; weight: number };

export type CutFont = (font: Buffer, cut: Cut) => Promise<Buffer>;

export const cutWoff2: CutFont = (font, { characters, weight }) =>
  subsetFont(font, characters, {
    targetFormat: 'woff2',
    variationAxes: { wght: weight },
    // 13 はライセンスの記載、14 はその URL。指定しないと切り出したファイルから消えるが、
    // OFL は配るフォントにも残すことを求めている
    preserveNameIds: [13, 14],
  });

const codePoints = (first: number, last: number): string =>
  Array.from({ length: last - first + 1 }, (_, index) =>
    String.fromCodePoint(first + index),
  ).join('');

const CELLS_PER_JIS_ROW = 94;
const EUC_JP_OFFSET = 0xa0;
const eucJp = new TextDecoder('euc-jp');

const jisRows = (first: number, last: number): string =>
  Array.from({ length: last - first + 1 }, (_row, rowIndex) =>
    Array.from({ length: CELLS_PER_JIS_ROW }, (_cell, cellIndex) =>
      eucJp.decode(
        Uint8Array.of(
          EUC_JP_OFFSET + first + rowIndex,
          EUC_JP_OFFSET + 1 + cellIndex,
        ),
      ),
    ),
  )
    .flat()
    .filter((character) => !character.includes('\u{FFFD}'))
    .join('');

// 英文の引用符と … は、隣の英数字との間を詰めて描く。別のファイルに分けると詰まらないので、
// 英文の記号も英数字と同じファイルに入れる
const LATIN = codePoints(0x20, 0x7e) + codePoints(0x20_10, 0x20_27);

// 読書リストに並ぶ外の記事の題のように、ソースに無い文も描くので、かなとよく使う記号は
// ソースに無くても入れておく
const SYMBOLS_AND_KANA =
  codePoints(0xa0, 0xff) + codePoints(0x20_00, 0x20_6f) + jisRows(1, 8);

const LEVEL_1_KANJI = jisRows(16, 47);

// トークの題や開催地のように DB に入れた文と、スライドの画像に重ねる文字も描くので、
// マイグレーションと、取り込んだデッキの字も集める
const SITE_TEXTS = [
  'apps/main/src/**/*.{css,json,mdx,ts,tsx}',
  'apps/main/public/talks/*/deck.json',
  'packages/database/migrations/*.sql',
];

// 消した漢字のクイズの題。どのページも使わない字が並び、入れると、すべてのページで読む量が増える
const UNUSED_TEXTS = ['packages/database/migrations/0002_quizzes.sql'];

const readSiteCharacters = async (rootDir: string): Promise<string> => {
  const paths = await Array.fromAsync(
    glob(SITE_TEXTS, { cwd: rootDir, exclude: UNUSED_TEXTS }),
  );
  const texts = await Promise.all(
    paths.map((path) => readFile(join(rootDir, path), 'utf8')),
  );
  return [...new Set(SYMBOLS_AND_KANA + texts.join(''))]
    .filter((character) => !LATIN.includes(character))
    .toSorted()
    .join('');
};

const FONTS_DIR = 'apps/main/src/styles/fonts';

export const writeSiteFonts = async (
  rootDir: string,
  cutFont: CutFont = cutWoff2,
): Promise<void> => {
  const font = await readFile(join(rootDir, FONTS_DIR, 'm-plus-2.ttf'));
  // 切り出し方を変えたときも切り出し直すように、このファイルの中身も切り出しの入力に数える
  const recipe = await readFile(import.meta.filename);
  const outDir = join(rootDir, FONTS_DIR, 'generated');

  const write = async (name: string, cut: Cut): Promise<void> => {
    const path = join(outDir, `${name}-${cut.weight.toString()}.woff2`);
    const inputPath = `${path}.input`;
    const input = createHash('sha256')
      .update(font)
      .update(recipe)
      .update(JSON.stringify(cut))
      .digest('hex');
    if (
      existsSync(path) &&
      existsSync(inputPath) &&
      (await readFile(inputPath, 'utf8')) === input
    ) {
      return;
    }
    // dev と Storybook を同時に動かしていると、片方が配っているファイルをもう片方が切り出し直すことが
    // ある。書きかけを配らせないように、別の名前で書き終えてから置き換える
    const temporaryPath = `${path}.${randomUUID()}.tmp`;
    await writeFile(temporaryPath, await cutFont(font, cut));
    await rename(temporaryPath, path);
    await writeFile(inputPath, input);
  };

  await mkdir(outDir, { recursive: true });
  const siteCharacters = await readSiteCharacters(rootDir);
  await Promise.all(
    FONT_WEIGHTS.flatMap((weight) => [
      write('latin', { characters: LATIN, weight }),
      write('site', { characters: siteCharacters, weight }),
      write('kanji', { characters: LEVEL_1_KANJI, weight }),
    ]),
  );
};

// npm で配られている M PLUS 2（@fontsource-variable/m-plus-2）は 119 のファイルに分かれていて、
// 1 つ届くたびにブラウザがページ全体を組み直す。文字の多い記事ではこれが重いので、元のフォントから
// 使う字だけを 3 種類のファイルに切り出す
export const siteFonts: Plugin = {
  name: 'k8o:site-fonts',
  buildStart: () => writeSiteFonts(join(import.meta.dirname, '../../../..')),
};
