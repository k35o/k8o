import { fileURLToPath } from 'node:url';

import { ARTICLES_DIR } from '@repo/blog/path';
import { createServer, parseSync } from 'vite';
import { describe, expect, it } from 'vitest';

import { blogDemoScripts, bundleDemoScript } from './blog-demo-scripts.ts';

const options = {
  root: fileURLToPath(new URL('../..', import.meta.url)),
  target: ['chrome120'],
};

const bundle = async (tsx: string): Promise<string> =>
  bundleDemoScript({ tsx, label: 'demo="test"' }, options);

describe('bundleDemoScript', () => {
  describe('正常系', () => {
    it('export default の部品を、本番版の React ごと import の無い 1 本の JS に束ねる', async () => {
      const code = await bundle(
        [
          "import { useState } from 'react';",
          '',
          'export default function App() {',
          '  const [count, setCount] = useState(0);',
          '  return <button onClick={() => setCount(count + 1)}>{count}</button>;',
          '}',
        ].join('\n'),
      );

      expect(
        parseSync('demo.js', code).program.body.map(({ type }) => type),
      ).not.toContain('ImportDeclaration');
      expect(code).not.toContain('process.env');
      expect(code).not.toContain('react.development');
      expect(code).toContain('createRoot');
    }, 60_000);
  });

  describe('異常系', () => {
    it('react と react-dom のほかを import すると投げる', async () => {
      await expect(
        bundle(
          "import { formatDate } from '@repo/date';\nexport default function App() { void formatDate; return null; }",
        ),
      ).rejects.toThrow(/react と react-dom だけ/u);
    }, 60_000);
  });
});

describe('blogDemoScripts', () => {
  describe('正常系', () => {
    it('dev は、まだ開いていない記事のファイルも見張る', async () => {
      const server = await createServer({
        configFile: false,
        logLevel: 'silent',
        root: options.root,
        server: { middlewareMode: true, ws: false },
        optimizeDeps: { noDiscovery: true },
        plugins: [
          blogDemoScripts(
            () => Promise.resolve([]),
            () => Promise.resolve(''),
          ),
        ],
      });
      try {
        await expect
          .poll(() => server.watcher.getWatched()[ARTICLES_DIR], {
            timeout: 10_000,
          })
          .toContain('abs-sign');
      } finally {
        await server.close();
      }
    }, 30_000);
  });
});
