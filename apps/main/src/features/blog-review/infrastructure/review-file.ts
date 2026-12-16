import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { cwd } from 'node:process';
import { setTimeout } from 'node:timers/promises';

// blog の path.ts と同じく、slug に `../` などを入れてディレクトリの外を指させない
const SLUG_RE = /^[a-z0-9-]+$/u;

const REVIEW_DIR = join(cwd(), '.blog-review');

const LOCK_RETRY_MS = 10;
const LOCK_TIMEOUT_MS = 2000;

export const reviewFilePath = (slug: string): string => {
  if (!SLUG_RE.test(slug)) {
    throw new Error(`Invalid slug: ${slug}`);
  }
  return join(REVIEW_DIR, `${slug}.json`);
};

const hasCode = (error: unknown, code: string): boolean =>
  error instanceof Error && 'code' in error && error.code === code;

export const readReviewFile = async (slug: string): Promise<unknown> => {
  try {
    const text = await readFile(reviewFilePath(slug), 'utf8');
    const value: unknown = JSON.parse(text);
    return value;
  } catch (error) {
    if (hasCode(error, 'ENOENT')) {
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

export const removeReviewFile = async (slug: string): Promise<void> => {
  await rm(reviewFilePath(slug), { force: true });
};

/** 記事のコメントのファイルかどうか。書きかけの別名や錠のファイルは含めない */
export const isReviewFile = (path: string): boolean =>
  dirname(path) === REVIEW_DIR && path.endsWith('.json');

const acquire = async (lock: string, deadline: number): Promise<void> => {
  try {
    await writeFile(lock, '', { flag: 'wx' });
  } catch (error) {
    if (!hasCode(error, 'EEXIST')) {
      throw error;
    }
    if (Date.now() > deadline) {
      throw new Error(
        `${lock} が残っています。ほかに書き込んでいなければ消してください`,
        { cause: error },
      );
    }
    await setTimeout(LOCK_RETRY_MS);
    await acquire(lock, deadline);
  }
};

/**
 * 記事のコメントを読んでから書き戻すまでを、ほかの書き込みと重ならないように1つずつ回す。
 * dev の口とスクリプトは別のプロセスなので、ファイルを錠にする
 */
export const withReviewLock = async <T>(
  slug: string,
  task: () => Promise<T>,
): Promise<T> => {
  const lock = `${reviewFilePath(slug)}.lock`;
  await mkdir(REVIEW_DIR, { recursive: true });
  await acquire(lock, Date.now() + LOCK_TIMEOUT_MS);
  try {
    return await task();
  } finally {
    await rm(lock, { force: true });
  }
};
