import type { Heading, PhrasingContent, Root } from 'mdast';
import { visit } from 'unist-util-visit';

const phrasingText = (nodes: readonly PhrasingContent[]): string =>
  nodes
    .map((node) => {
      if (node.type === 'text' || node.type === 'inlineCode') {
        return node.value;
      }
      return 'children' in node ? phrasingText(node.children) : '';
    })
    .join('');

// インラインコードや強調を含む見出しでも全文を採る。見出しの id と目次のリンク先は、どちらもこの文字にする
export const headingText = (heading: Heading): string =>
  phrasingText(heading.children);

// 見出しの文字を id に付ける remark プラグイン
export default function remarkHeadingId(): (tree: Root) => void {
  return (tree) => {
    visit(tree, 'heading', (heading) => {
      const id = headingText(heading);
      if (id !== '') {
        heading.data = { ...heading.data, hProperties: { id } };
      }
    });
  };
}
