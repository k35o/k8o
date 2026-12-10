import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cwd } from 'node:process';

// blog の path.ts と同じく、slug に `../` などを入れてディレクトリの外を指させない
const SLUG_RE = /^[a-z0-9-]+$/u;

const REVIEW_DIR = join(cwd(), '.blog-review');

export const reviewFilePath = (slug: string): string => {
  if (!SLUG_RE.test(slug)) {
    throw new Error(`Invalid slug: ${slug}`);
  }
  return join(REVIEW_DIR, `${slug}.json`);
};

const isNotFound = (error: unknown): boolean =>
  error instanceof Error && 'code' in error && error.code === 'ENOENT';

export const readReviewFile = async (slug: string): Promise<unknown> => {
  try {
    const text = await readFile(reviewFilePath(slug), 'utf8');
    const value: unknown = JSON.parse(text);
    return value;
  } catch (error) {
    if (isNotFound(error)) {
      return null;
    }
    throw error;
  }
};

// dev の口とスクリプトが同じファイルを読むので、書きかけを読ませないよう別名に書いてから置き換える
export const writeReviewFile = async (
  slug: string,
  value: unknown,
): Promise<void> => {
  const path = reviewFilePath(slug);
  await mkdir(REVIEW_DIR, { recursive: true });
  await writeFile(`${path}.tmp`, `${JSON.stringify(value, null, 2)}\n`);
  await rename(`${path}.tmp`, path);
};
