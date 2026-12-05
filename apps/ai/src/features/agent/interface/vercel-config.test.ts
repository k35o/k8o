import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { describe, expect, it } from 'vitest';

type VercelConfig = {
  functions?: Record<string, { supportsCancellation?: boolean }>;
};

const vercelConfig: VercelConfig = JSON.parse(
  readFileSync(join(cwd(), 'vercel.json'), 'utf8'),
);

describe('vercel.json', () => {
  describe('正常系', () => {
    it('関数に supportsCancellation を付けない（付けるとブラウザの切断で生成が止まり、返答が保存されない）', () => {
      expect(
        Object.entries(vercelConfig.functions ?? {}).filter(
          ([, config]) => config.supportsCancellation !== undefined,
        ),
      ).toStrictEqual([]);
    });
  });
});
