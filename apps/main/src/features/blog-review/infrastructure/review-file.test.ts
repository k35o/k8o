import { describe, expect, it } from 'vitest';

import { isReviewFile, reviewFilePath } from './review-file';

describe('isReviewFile', () => {
  describe('正常系', () => {
    it('記事のコメントのファイルを見分ける', () => {
      expect(isReviewFile(reviewFilePath('zstd'))).toBe(true);
    });

    it('書きかけの別名と錠のファイルは含めない', () => {
      expect(
        [`${reviewFilePath('zstd')}.tmp`, `${reviewFilePath('zstd')}.lock`].map(
          isReviewFile,
        ),
      ).toStrictEqual([false, false]);
    });

    it('ほかのディレクトリの JSON は含めない', () => {
      expect(isReviewFile('/tmp/.blog-review/zstd.json')).toBe(false);
    });
  });
});
