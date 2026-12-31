import { readFile } from 'node:fs/promises';

import { getTalks as readTalks } from '@repo/api/build-data';
import type { Talk as ApiTalk } from '@repo/api/build-data';
import { parsePdfDeck } from '@repo/talk-deck/deck';
import type { PdfDeck } from '@repo/talk-deck/deck';

import { pdfDeckPath } from './path';
import { pdfPageSources } from './pdf-deck';

type Cover = {
  src: string;
  srcSet: string;
  width: number;
  height: number;
};

export type Talk = Omit<ApiTalk, 'slug'> & {
  // k8o.me のデッキの slug。デッキが無ければ null
  deckSlug: string | null;
  cover: Cover | null;
  slidesHref: string | null;
};

// マニフェストが無いことだけを null にし、壊れたマニフェストはそのまま投げる
export const findPdfDeck = async (slug: string): Promise<PdfDeck | null> => {
  let json: string;
  try {
    json = await readFile(pdfDeckPath(slug), 'utf8');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
  return parsePdfDeck(JSON.parse(json));
};

// slug を持つトークのデッキ。PDF から作ったマニフェストが無ければ null。
// 本番のビルドは中身の無い slug で止まるので、null になるのはストアを読まない preview と手元
const findDeck = async (slug: string): Promise<PdfDeck | null> => {
  const deck = await findPdfDeck(slug);
  if (deck === null) {
    console.warn(
      `トーク "${slug}" のデッキのマニフェストが無いため、デッキを出しません`,
    );
  }
  return deck;
};

// 一覧に出す表紙。デッキの 1 ページ目
const coverOf = (slug: string, deck: PdfDeck): Cover | null => {
  const [first] = deck.pages;
  return first === undefined
    ? null
    : {
        ...pdfPageSources(slug, 1),
        width: first.width,
        height: first.height,
      };
};

const withDeck = async ({ slug, ...talk }: ApiTalk): Promise<Talk> => {
  const deck = slug === null ? null : await findDeck(slug);
  return slug === null || deck === null
    ? { ...talk, deckSlug: null, cover: null, slidesHref: null }
    : {
        ...talk,
        deckSlug: slug,
        cover: coverOf(slug, deck),
        slidesHref: `/talks/${slug}`,
      };
};

// api の一覧の並びのまま、トークにデッキの slug・表紙・スライドのリンク先を足す
export const getTalks = async (): Promise<Talk[]> =>
  Promise.all((await readTalks()).map(async (talk) => withDeck(talk)));
