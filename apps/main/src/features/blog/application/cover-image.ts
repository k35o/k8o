import { readFile } from 'node:fs/promises';

import { blogCoverImagePath } from './path';

export const readBlogCoverImage = async (slug: string): Promise<string> =>
  `data:image/png;base64,${await readFile(blogCoverImagePath(slug), 'base64')}`;
