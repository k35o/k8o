import type { MDXContent } from 'mdx/types';

const articles = import.meta.glob<MDXContent>('./articles/*/article.mdx', {
  import: 'default',
});

/** 記事の本文を描く部品を、slug から読み込む。Vite の中でだけ動く */
export const articleLoaders: ReadonlyMap<string, () => Promise<MDXContent>> =
  new Map(
    Object.entries(articles).map(([file, load]) => [
      file.replaceAll(/^\.\/articles\/|\/article\.mdx$/gu, ''),
      load,
    ]),
  );
