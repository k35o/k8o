import type { MDXContent } from 'mdx/types';

type CoverImage = {
  src: string;
  srcSet: string | undefined;
  width: number;
  height: number;
};

const bySlug = <T>(
  files: Record<string, () => Promise<T>>,
): ReadonlyMap<string, () => Promise<T>> =>
  new Map(
    Object.entries(files).map(([file, load]) => [
      file.replaceAll(/^\.\/articles\/|\/.+$/gu, ''),
      load,
    ]),
  );

/** 記事の本文を描く部品を、slug から読み込む。Vite の中でだけ動く */
export const articleLoaders: ReadonlyMap<string, () => Promise<MDXContent>> =
  bySlug(
    import.meta.glob<MDXContent>('./articles/*/article.mdx', {
      import: 'default',
    }),
  );

/** 記事の _images/cover.png を、slug から読み込む。@k8ordo/framework の Vite の中でだけ動く */
export const coverImageLoaders: ReadonlyMap<string, () => Promise<CoverImage>> =
  bySlug(
    import.meta.glob<CoverImage>('./articles/*/_images/cover.png', {
      query: '?img',
      import: 'default',
    }),
  );
