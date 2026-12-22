const TEXT_TAGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p'] as const;

export type PdfTextTag = (typeof TEXT_TAGS)[number];

type Box = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type PdfLine = Box & { text: string };

export type PdfBlock =
  | { tag: 'img'; alt: string }
  | { tag: PdfTextTag; lines: PdfLine[] };

type PdfLink = Box & { href: string };

type PdfPage = {
  // 1920w の画像の寸法
  width: number;
  height: number;
  blocks: PdfBlock[];
  // 発表者ノート。無いページは空の文字列
  notes: string;
  // 位置と大きさはページに対する割合。href は PDF が書いた値なので、http(s) だけを通す
  links: PdfLink[];
};

export type PdfDeck = { pages: PdfPage[] };

type Path = ReadonlyArray<string | number>;

type Slot = { value: unknown; path: Path };

const refuse = (path: Path, reason: string): never => {
  throw new TypeError(`デッキの ${JSON.stringify(path)} ${reason}`);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const fieldOf = ({ value, path }: Slot, key: string): Slot => ({
  value: isRecord(value)
    ? value[key]
    : refuse(path, 'がオブジェクトではありません'),
  path: [...path, key],
});

const itemsOf = ({ value, path }: Slot): Slot[] =>
  Array.isArray(value)
    ? value.map((item: unknown, index) => ({
        value: item,
        path: [...path, index],
      }))
    : refuse(path, 'が配列ではありません');

const readString = ({ value, path }: Slot): string =>
  typeof value === 'string' ? value : refuse(path, 'が文字列ではありません');

const readRatio = ({ value, path }: Slot): number =>
  typeof value === 'number' && value >= 0 && value <= 1
    ? value
    : refuse(path, 'が 0 から 1 の数ではありません');

const readSize = ({ value, path }: Slot): number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0
    ? value
    : refuse(path, 'が正の整数ではありません');

const readBox = (box: Slot): Box => ({
  left: readRatio(fieldOf(box, 'left')),
  top: readRatio(fieldOf(box, 'top')),
  width: readRatio(fieldOf(box, 'width')),
  height: readRatio(fieldOf(box, 'height')),
});

const readLine = (line: Slot): PdfLine => ({
  text: readString(fieldOf(line, 'text')),
  ...readBox(line),
});

const readBlock = (block: Slot): PdfBlock => {
  const { value: tag, path } = fieldOf(block, 'tag');
  if (tag === 'img') {
    return { tag, alt: readString(fieldOf(block, 'alt')) };
  }
  const textTag = TEXT_TAGS.find((candidate) => candidate === tag);
  return textTag === undefined
    ? refuse(path, 'が画像でも見出しでも段落でもありません')
    : { tag: textTag, lines: itemsOf(fieldOf(block, 'lines')).map(readLine) };
};

const readLink = (link: Slot): PdfLink => {
  const href = fieldOf(link, 'href');
  const url = readString(href);
  return {
    href: /^https?:\/\//u.test(url)
      ? url
      : refuse(href.path, 'が http(s) の URL ではありません'),
    ...readBox(link),
  };
};

const readPage = (page: Slot): PdfPage => ({
  width: readSize(fieldOf(page, 'width')),
  height: readSize(fieldOf(page, 'height')),
  blocks: itemsOf(fieldOf(page, 'blocks')).map(readBlock),
  notes: readString(fieldOf(page, 'notes')),
  links: itemsOf(fieldOf(page, 'links')).map(readLink),
});

export const parsePdfDeck = (value: unknown): PdfDeck => {
  const pages = fieldOf({ value, path: [] }, 'pages');
  const items = itemsOf(pages);
  return items.length === 0
    ? refuse(pages.path, 'にページがありません')
    : { pages: items.map(readPage) };
};
