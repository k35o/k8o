import remarkFrontmatter from 'remark-frontmatter';
import remarkMath from 'remark-math';

import remarkHeadingId from './heading.ts';

// MDX の remark 側の preset。apps/main の vite.config.ts の MDX と、記事を素の markdown に変換する
// markdown.ts の両方が使い、同じ構文で読む。remark-math がないと
// $\mathbb{N}$ のような数式内の {} が MDX の式として解釈される
const remarkPreset = {
  plugins: [remarkMath, remarkFrontmatter, remarkHeadingId],
};

export default remarkPreset;
