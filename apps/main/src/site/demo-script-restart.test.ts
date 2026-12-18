import { describe, expect, it } from 'vitest';

import { demoScriptChangeHandler } from './demo-script-restart';

const ARTICLE = '/repo/apps/main/src/content/blog/marker/article.mdx';

type Recorded = {
  onChange: (file: string) => Promise<void>;
  reads: () => number;
  restarts: () => number;
  warnings: string[];
};

const handlerWith = (
  allowed: readonly string[],
  readHashes: () => Promise<readonly string[]>,
): Recorded => {
  let reads = 0;
  let restarts = 0;
  const warnings: string[] = [];
  const onChange = demoScriptChangeHandler({
    allowed,
    readHashes: () => {
      reads += 1;
      return readHashes();
    },
    restart: () => {
      restarts += 1;
      return Promise.resolve();
    },
    warn: (message) => {
      warnings.push(message);
    },
  });
  return {
    onChange,
    reads: () => reads,
    restarts: () => restarts,
    warnings,
  };
};

describe('demoScriptChangeHandler', () => {
  describe('正常系', () => {
    it('記事に、立ち上げたときに許していない例の script が増えたら、dev を立て直す', async () => {
      const handler = handlerWith(["'sha256-bridge'"], () =>
        Promise.resolve(["'sha256-bridge'", "'sha256-new'"]),
      );

      await handler.onChange(ARTICLE);

      expect(handler.restarts()).toBe(1);
    });

    it('記事から例の script が減っただけなら、立て直さない', async () => {
      const handler = handlerWith(["'sha256-bridge'", "'sha256-old'"], () =>
        Promise.resolve(["'sha256-bridge'"]),
      );

      await handler.onChange(ARTICLE);

      expect(handler.restarts()).toBe(0);
    });

    it('記事の MDX でないファイルが変わっても、ハッシュを取り直さない', async () => {
      const handler = handlerWith([], () => Promise.resolve(["'sha256-new'"]));

      await handler.onChange('/repo/apps/main/src/content/blog/marker/og.png');
      await handler.onChange('/repo/apps/main/src/routes/page.tsx');

      expect(handler.reads()).toBe(0);
      expect(handler.restarts()).toBe(0);
    });

    it('立て直しを始めたあとに記事を保存しても、立て直しを重ねない', async () => {
      const handler = handlerWith([], () => Promise.resolve(["'sha256-new'"]));

      await Promise.all([handler.onChange(ARTICLE), handler.onChange(ARTICLE)]);
      await handler.onChange(ARTICLE);

      expect(handler.restarts()).toBe(1);
    });
  });

  describe('異常系', () => {
    it('書きかけの記事で例を読めなければ、立て直さずに理由を知らせる', async () => {
      const handler = handlerWith([], () =>
        Promise.reject(
          new Error(
            'demo="basic" のコードブロックの言語は html・css・js・tsx のどれかにする: ts',
          ),
        ),
      );

      await handler.onChange(ARTICLE);

      expect(handler.restarts()).toBe(0);
      expect(handler.warnings).toStrictEqual([
        '記事の動く例の script のハッシュを取り直せなかった: demo="basic" のコードブロックの言語は html・css・js・tsx のどれかにする: ts',
      ]);
    });
  });
});
