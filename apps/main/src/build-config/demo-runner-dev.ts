import { runnerPage } from '@repo/demo-sandbox/runner-page';
import type { Plugin } from 'vite';

import { DEMO_RUNNER_DEV_PATH } from '../shared/demo/demo-runner-url.ts';
import { SITE_URL } from '../shared/site/site-url.ts';

// 開いている記事の origin にだけ応える実行ページを作って返す。手元の URL は、ブランチの名前やポートで変わる。
// 設定ファイルが Node で読むので、@repo/demo-sandbox を直しても、dev を立て直すまで前のページを返す
export const demoRunnerDev: Plugin = {
  name: 'k8o:demo-runner-dev',
  configureServer(server) {
    server.middlewares.use(DEMO_RUNNER_DEV_PATH, (request, response) => {
      const { html, headers } = runnerPage(
        new URL(request.headers.referer ?? SITE_URL).origin,
      );
      // framework() が先に付けた、サイトの頭を外す
      for (const name of response.getHeaderNames()) response.removeHeader(name);
      response.writeHead(200, {
        ...headers,
        'Content-Type': 'text/html; charset=utf-8',
      });
      response.end(html);
    });
  },
};
