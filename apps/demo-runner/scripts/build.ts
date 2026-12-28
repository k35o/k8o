import { mkdir, writeFile } from 'node:fs/promises';

import { runnerPage } from '@repo/demo-sandbox/runner-page';

// 応答の頭を runnerPage からそのまま使うため、vercel.json の headers ではなく、Vercel の Build Output API の形で
// 書く。vercel build がここから拾う
const output = new URL('../.vercel/output/', import.meta.url);
const { html, headers } = runnerPage('https://k8o.me');

await mkdir(new URL('static/', output), { recursive: true });
await writeFile(new URL('static/index.html', output), html);
await writeFile(
  new URL('config.json', output),
  JSON.stringify({
    version: 3,
    routes: [
      {
        src: '^/.*$',
        // X-Commit-Sha は、配ったあとの確認（vercel-prebuilt.yml）が、切り替わる前の版の応答と見分けるための印
        headers: { ...headers, 'X-Commit-Sha': process.env['GITHUB_SHA'] },
        continue: true,
      },
    ],
  }),
);
