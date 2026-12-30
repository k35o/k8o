import { DEMO_ASSETS } from '@repo/demo-sandbox/assets';
import type { Plugin, ViteDevServer } from 'vite';

import { DEMO_SCRIPT } from './patterns.ts';

// 記事の動く例だけが使う画像と音源（public/demos/<slug>/）と、例の js（DEMO_SCRIPT）の応答の頭。例の文書は origin を持たず、
// サイトのファイルはどれも別の origin のものになる。canvas に描いて読み出す例（PNG にしてコピーする例）は、
// CORS で読んだ画像でないと canvas が汚れて読み出せず、module の script は CORS でないと読めないので、どの origin にも
// 読ませる。置くのは公開の静的なファイルだけ
export const DEMO_ASSETS_HEADERS = { 'Access-Control-Allow-Origin': '*' };

export const DEMO_FILES: readonly string[] = [
  `^${DEMO_ASSETS}.+$`,
  `^${DEMO_SCRIPT}$`,
];

const isDemoFile = (url: string): boolean => {
  const [path = ''] = url.split('?');
  return DEMO_FILES.some((file) => new RegExp(file, 'u').test(path));
};

type Middlewares = ViteDevServer['middlewares'];

const allowAnyOrigin = (middlewares: Middlewares): void => {
  middlewares.use((request, response, next) => {
    if (isDemoFile(request.url ?? '')) {
      for (const [name, value] of Object.entries(DEMO_ASSETS_HEADERS)) {
        response.setHeader(name, value);
      }
    }
    next();
  });
};

// vercel() の規則は Vercel だけが当てるので、dev と preview ではここで付ける。Vite の cors は手元の
// origin にしか答えず、origin を持たない例（Origin: null）には頭を返さない
export const demoAssetsCors: Plugin = {
  name: 'k8o:demo-assets-cors',
  configureServer(server) {
    allowAnyOrigin(server.middlewares);
  },
  configurePreviewServer(server) {
    allowAnyOrigin(server.middlewares);
  },
};
