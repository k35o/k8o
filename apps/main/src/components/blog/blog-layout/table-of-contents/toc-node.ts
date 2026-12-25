export type TocNode = {
  text: string;
  children?: readonly TocNode[];
};

export const hasHeading = (nodes: readonly TocNode[], id: string): boolean =>
  nodes.some(
    (node) =>
      node.text === id ||
      (node.children !== undefined && hasHeading(node.children, id)),
  );

const countHeadings = (nodes: readonly TocNode[]): number =>
  nodes.reduce(
    (total, node) => total + 1 + countHeadings(node.children ?? []),
    0,
  );

const LONG_TOC_COUNT = 50;

/** 開いた直後に全体が見渡せないほど見出しが多く、節ごとに折りたたむか */
export const isLongToc = (nodes: readonly TocNode[]): boolean =>
  countHeadings(nodes) >= LONG_TOC_COUNT;
