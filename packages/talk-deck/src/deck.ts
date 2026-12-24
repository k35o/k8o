import { field } from '@k8ordo/field';
import type { ValueOf } from '@k8ordo/field';
import { toStandardSchema } from '@k8ordo/field/standard';

const ratioField = field.number({ required: true, min: 0, max: 1 });

// 位置と大きさはページに対する割合
const boxFields = {
  left: ratioField,
  top: ratioField,
  width: ratioField,
  height: ratioField,
};

const lineField = field.object({
  text: field.present(field.string()),
  ...boxFields,
});

const textBlockField = field.object({
  lines: field.present(field.list(lineField)),
});

const blockField = field.union('tag', {
  img: field.object({ alt: field.present(field.string()) }),
  h1: textBlockField,
  h2: textBlockField,
  h3: textBlockField,
  h4: textBlockField,
  h5: textBlockField,
  h6: textBlockField,
  p: textBlockField,
});

const linkField = field.object({
  // PDF が書いた値なので、http(s) だけを通す
  href: field.string({ required: true, pattern: String.raw`https?://[\s\S]*` }),
  ...boxFields,
});

const pageField = field.object({
  // 1920w の画像の寸法
  width: field.integer({ required: true, min: 1 }),
  height: field.integer({ required: true, min: 1 }),
  blocks: field.present(field.list(blockField)),
  // 発表者ノート。無いページは空の文字列
  notes: field.present(field.string()),
  links: field.present(field.list(linkField)),
});

const deckField = field.object({ pages: field.list(pageField, { min: 1 }) });

const deckSchema = toStandardSchema(deckField);

export type PdfLine = ValueOf<typeof lineField>;

export type PdfBlock = ValueOf<typeof blockField>;

export type PdfTextTag = Exclude<PdfBlock['tag'], 'img'>;

export type PdfDeck = ValueOf<typeof deckField>;

export const parsePdfDeck = (value: unknown): PdfDeck => {
  const deck = deckSchema['~standard'].validate(value);
  if (deck.issues === undefined) {
    return deck.value;
  }
  throw new TypeError(
    `デッキを読めません: ${deck.issues
      .map(({ path, message }) => `${JSON.stringify(path)} ${message}`)
      .join('、')}`,
  );
};
