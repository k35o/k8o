import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { tokens } from '@k8ordo/ui/tokens';
import { describe, expect, it } from 'vitest';

import { THEME_COLOR } from './theme-color';

const srcDir = join(cwd(), 'src');

const tsxFiles = readdirSync(srcDir, {
  recursive: true,
  encoding: 'utf8',
}).filter((file) => file.endsWith('.tsx'));

describe('THEME_COLOR', () => {
  describe('正常系', () => {
    it('明るいテーマと暗いテーマの bg-surface のトークンと同じ色である', () => {
      const [root] = tokens.resolutionOrder[0].sources;
      const dark = tokens.resolutionOrder.find(
        (entry) => entry.name === ':root color-scheme: dark',
      );

      expect(root['color-bg-surface'].$value).toBe('{gray-50}');
      expect(dark).toHaveProperty(
        ['contexts', 'on', 0, 'color-bg-surface', '$value'],
        '{gray-950}',
      );
      expect(THEME_COLOR).toStrictEqual({
        light: `oklch(${root['gray-50'].$value.components.join(' ')})`,
        dark: `oklch(${root['gray-950'].$value.components.join(' ')})`,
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
