import { diffWords } from 'diff';

export type DiffPart = { kind: 'same' | 'removed' | 'added'; text: string };

const segmenter = new Intl.Segmenter('ja', { granularity: 'word' });

/** 直す前と直したあとを、日本語の語のまとまりで比べる */
export const wordDiffOf = (before: string, after: string): DiffPart[] =>
  diffWords(before, after, { intlSegmenter: segmenter }).map(
    ({ added, removed, value }) => ({
      kind: added ? 'added' : removed ? 'removed' : 'same',
      text: value,
    }),
  );
