import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { describe, expect, it } from 'vitest';

import { THEME_COLOR } from './theme-color';

const srcDir = join(cwd(), 'src');

const tsxFiles = readdirSync(srcDir, {
  recursive: true,
  encoding: 'utf8',
}).filter((file) => file.endsWith('.tsx'));

describe('THEME_COLOR', () => {
  describe('正常系', () => {
    it('明るいテーマは :root の、暗いテーマは :root color-scheme: dark の bg-surface の色を、CSS の oklch() で返す', () => {
      expect(THEME_COLOR).toStrictEqual({
        light: 'oklch(0.975 0.001 235)',
        dark: 'oklch(0.18 0.001 235)',
      });
    });

    it('部品は theme-color の meta を書かない（ColorSchemeScript が書いたものより後ろになり、使われない）', () => {
      expect(
        tsxFiles.filter((file) =>
          /name=["']theme-color["']/u.test(
            readFileSync(join(srcDir, file), 'utf8'),
          ),
        ),
      ).toStrictEqual([]);
    });
  });
});
