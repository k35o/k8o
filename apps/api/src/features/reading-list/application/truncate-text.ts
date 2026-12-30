const graphemeSegmenter = new Intl.Segmenter(undefined, {
  granularity: 'grapheme',
});

export const truncateText = (text: string, max: number): string => {
  const graphemes = Array.from(
    graphemeSegmenter.segment(text),
    ({ segment }) => segment,
  );
  return graphemes.length <= max
    ? text
    : `${graphemes.slice(0, max - 1).join('')}…`;
};
