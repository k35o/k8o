import type { ReactNode } from 'react';

import { BlogCoverView } from '../src/features/blog/ui/blog-cover/blog-cover-view';

// 記事のカードの Story に出す、色を付けないコードの cover
export const codeCover = (...lines: readonly string[]): ReactNode => (
  <BlogCoverView
    cover={{
      kind: 'code',
      lines: lines.map((content) => [
        { content, light: '#383a42', dark: '#a9b2c3' },
      ]),
    }}
  />
);
