import { defineFonts } from '@k8ordo/framework/fonts';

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

// npm で配られている M PLUS 2（@fontsource-variable/m-plus-2）は 119 のファイルに分かれていて、
// 1 つ届くたびにブラウザがページ全体を組み直す。文字の多い記事ではこれが重いので、元のフォントから
// 使う字だけを切り出す
export default defineFonts(
  // [450, 700] と 1 つにまとめると可変フォントのまま残り、太さごとに分けるより重い
  [450, 700].map((weight) => ({
    family: 'M PLUS 2',
    source: './styles/fonts/m-plus-2.ttf',
    weight,
    cuts: [
      // サイトの文に無い漢字は、読書リストのように外の記事の題を並べるページだけが使うので、別のファイルに
      // する。range が無いと、M PLUS 2 に字形の無い矢印や絵文字のあるページも、字形を探すために読みに行く
      { range: 'U+4E00-9FFF', characters: LEVEL_1_KANJI },
      {
        characters: SYMBOLS_AND_KANA,
        // トークの題や開催地のように DB に入れた文と、スライドの画像に重ねる文字も描くので、
        // マイグレーションと、取り込んだデッキの字も集める
        charactersIn: [
          'src/**/*.{css,json,mdx,ts,tsx}',
          '../../packages/blog/src/**/*.{css,json,mdx,ts,tsx}',
          'public/talks/*/deck.json',
          '../../packages/database/migrations/*.sql',
          // 消した漢字のクイズの題。どのページも使わない字が並び、入れると、すべてのページで読む量が増える
          '!../../packages/database/migrations/0002_quizzes.sql',
        ],
      },
      // 英数字は OS の書体と幅が違い、描いたあとで差し替わると折り返しが変わって layout-shift が出る。
      // 日本語の字は差し替わっても幅が変わらず、一緒に preload すると帯域を取り合って最初の表示が
      // 遅れるので、英数字のファイルだけを preload する。range で日本語の字を外さないと、日本語の
      // ファイルを読み始めるのが、このファイルに字が無いと分かってからになる
      { range: 'U+0-2FFF', characters: LATIN, preload: true },
    ],
  })),
);
