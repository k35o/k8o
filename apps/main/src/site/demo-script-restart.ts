import type { Plugin } from 'vite';

import { ARTICLE_FILE } from './blog-demo-scripts.ts';

type DemoScriptWatch = {
  allowed: readonly string[];
  readHashes: () => Promise<readonly string[]>;
  restart: () => Promise<void>;
  warn: (message: string) => void;
};

export const demoScriptChangeHandler = ({
  allowed,
  readHashes,
  restart,
  warn,
}: DemoScriptWatch): ((file: string) => Promise<void>) => {
  const known = new Set(allowed);
  let restarting = false;
  return async (file) => {
    if (!ARTICLE_FILE.test(file)) return;
    let hashes: readonly string[];
    try {
      hashes = await readHashes();
    } catch (error) {
      warn(
        `記事の動く例の script のハッシュを取り直せなかった: ${error instanceof Error ? error.message : String(error)}`,
      );
      return;
    }
    if (restarting || hashes.every((hash) => known.has(hash))) return;
    restarting = true;
    await restart();
  };
};

// framework() の csp は dev でも立ち上げたときの値で固まり、例の文書は srcdoc で記事の CSP を引き継ぐ。
// 記事に足した例の script を許すには、dev を立て直して vite.config にハッシュを取り直させる
export const restartOnNewDemoScripts = (
  allowed: readonly string[],
  readHashes: () => Promise<readonly string[]>,
): Plugin => ({
  name: 'k8o:restart-on-new-demo-scripts',
  apply: 'serve',
  configureServer(server) {
    const onChange = demoScriptChangeHandler({
      allowed,
      readHashes,
      restart: () => server.restart(),
      warn: (message) => {
        server.config.logger.warn(message);
      },
    });
    server.watcher.on('all', (_event, file) => {
      void onChange(file);
    });
  },
});
