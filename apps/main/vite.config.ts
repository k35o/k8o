import { fileURLToPath } from 'node:url';

import betterCssModules from '@better-css-modules/vite';
import { vercel } from '@k8ordo/framework/vercel';
import { framework, scriptHash } from '@k8ordo/framework/vite';
import mdx from '@mdx-js/rollup';
import { readArticle } from '@repo/blog/article';
import { readDemos } from '@repo/blog/demos';
import { listArticleSlugs } from '@repo/blog/path';
import { DOCUMENT_SCRIPTS } from '@repo/demo-sandbox/document';
import rehypePreset from '@repo/mdx-preset/rehype';
import remarkPreset from '@repo/mdx-preset/remark';
import { defineConfig } from 'vite';
import type { Plugin, UserConfigFnPromise } from 'vite';

import {
  blogDemoScripts,
  demoBundler,
} from './src/build-config/blog-demo-scripts.ts';
import type { TsxDemo } from './src/build-config/blog-demo-scripts.ts';
import { blogReviewApi } from './src/build-config/blog-review-api.ts';
import {
  browserTargets,
  emitBrowserTargetsVersion,
} from './src/build-config/browser-targets.ts';
import { demoAssetsCors } from './src/build-config/demo-assets.ts';
import { demoRunnerDev } from './src/build-config/demo-runner-dev.ts';
import {
  blobStore,
  fillMissingPdfDecks,
  publicSiteStore,
  syncPdfDecks,
} from './src/build-config/pdf-deck-sync.ts';
import {
  pagePolicy,
  securityHeaders,
} from './src/build-config/security-headers.ts';
import type { DeployTarget } from './src/build-config/security-headers.ts';
import {
  BEFORE_FILES,
  BEFORE_NOT_FOUND,
} from './src/build-config/vercel-routes.ts';
import { SITE_URL } from './src/shared/site/site-url.ts';

// vercel build は VERCEL_ENV を自分では付けないので、vercel-prebuilt.yml の deploy-production と
// deploy-preview が付ける DEPLOY_TARGET で preview のビルドを見分ける
const deployTarget: DeployTarget =
  process.env['DEPLOY_TARGET'] === 'preview' ? 'preview' : 'production';

// dev で記事を直したら束ね直すので、そのつど記事のファイルを読む
const readTsxDemos = async (): Promise<TsxDemo[]> => {
  const perArticle = await Promise.all(
    listArticleSlugs().map(async (slug) =>
      readDemos((await readArticle(slug)).tree)
        .filter(({ tsx }) => tsx !== '')
        .map(({ name, tsx }) => ({ slug, name, tsx })),
    ),
  );
  return perArticle.flat();
};

// 本番と preview のビルドは、DB の active のデータセットの最低版をターゲットにする。dev は framework() の既定に任せる
const readBuildTargets = async () => {
  const { getActiveMinVersions } = await import('@repo/api/build-data');
  const active = await getActiveMinVersions();
  if (active === null) {
    throw new Error(
      'DB に active のデータセットが無く、ビルドのターゲットを決められない',
    );
  }
  return {
    upstreamVersion: active.upstreamVersion,
    targets: browserTargets(active.minVersions),
  };
};

// slug を持つトークのデッキ
const readPdfDeckSlugs = async (): Promise<string[]> => {
  const { getTalks } = await import('@repo/api/build-data');
  return (await getTalks()).flatMap(({ slug }) =>
    slug === null ? [] : [slug],
  );
};

let pdfDecks: Promise<void> | undefined;

// PDF から作ったデッキの中身は公開のリポジトリに置かず、slug を持つトークのものだけをストアから
// public/talks/<slug>/ へ取り込む。ビルドの初めに済ませ、paths.ts（トークの一覧がマニフェストを読む）と public の
// 写しはそのあとに走る。
// ストアのトークンは slug を入れる前のデッキも読めるので、本番のビルドにだけ渡す。トークンの無い preview と
// 手元は、手元に無いデッキだけを、k8o.me に公開されているファイルから写す。/talks/:slug は値が 1 つも無いと
// ビルドが止まるので、ストアを読めないビルドにも公開済みのデッキを持たせる。upload:talk-deck が手元に書いた
// デッキは置き換えない
const syncPdfDecksOfTalks = (): Promise<void> => {
  pdfDecks ??= (async () => {
    // workflow は、secret の無い環境にも空の文字列でこの変数を渡す
    const hasToken = Boolean(process.env['BLOB_READ_WRITE_TOKEN']);
    const decksDir = fileURLToPath(new URL('./public/talks', import.meta.url));
    if (hasToken) {
      await syncPdfDecks({
        slugs: await readPdfDeckSlugs(),
        decksDir,
        store: blobStore,
      });
      return;
    }
    if (process.env['DEPLOY_TARGET'] === 'production') {
      const slugs = await readPdfDeckSlugs();
      if (slugs.length > 0) {
        throw new Error(
          `BLOB_READ_WRITE_TOKEN が無く、PDF のデッキを取り込めない: ${slugs.join(', ')}`,
        );
      }
      return;
    }
    // DB や k8o.me に届かなくても、手元にあるデッキで dev とビルドを進める
    try {
      await fillMissingPdfDecks({
        slugs: await readPdfDeckSlugs(),
        decksDir,
        store: publicSiteStore('https://k8o.me'),
      });
    } catch (error) {
      console.warn('k8o.me から公開済みのデッキを写せなかった', error);
    }
  })();
  return pdfDecks;
};

const pdfDeckSync: Plugin = {
  name: 'k8o:pdf-deck-sync',
  buildStart: syncPdfDecksOfTalks,
};

const config: UserConfigFnPromise = async ({ command, isPreview }) => {
  // k8ordo generate（typegen）も command を build にして設定を読むが、CI のそこには DB が無い。
  // DB の無いビルドはページを書くところで止まるので、ここでは接続先があるときだけ読む
  const buildTargets =
    command === 'build' && Boolean(process.env['K8O_TURSO_DATABASE_URL'])
      ? await readBuildTargets()
      : null;
  const bundleTsxDemo = demoBundler({
    root: import.meta.dirname,
    target: buildTargets?.targets.build,
  });
  return {
    resolve: { tsconfigPaths: true },
    // @repo/baseline などの共有パッケージは in-source のテストを持つ。置き換えないとテストの本体が client のバンドルに残る
    define: { 'import.meta.vitest': 'undefined' },
    server: {
      port: Number(process.env['PORT']) || 5173,
      // vercel() の中継は Vercel だけが当てるので、dev ではここで中継する
      proxy: {
        '^/reading-list/feed(?:\\?|$)': {
          target: 'https://api.k8o.me',
          changeOrigin: true,
          rewrite: (path) =>
            path.replace(/^\/reading-list\/feed/u, '/public/reading-list/feed'),
        },
      },
    },
    plugins: [
      pdfDeckSync,
      // framework() の React と plugin-rsc より先に、MDX を JSX にする
      {
        enforce: 'pre',
        ...mdx({
          remarkPlugins: [remarkPreset],
          rehypePlugins: [rehypePreset],
        }),
      },
      framework({
        mode: 'static',
        site: SITE_URL,
        reactCompiler: true,
        // vite dev だけ dev の値にする。vite preview はビルドと同じ値を送る
        headers: securityHeaders(
          command === 'serve' && isPreview !== true
            ? 'development'
            : deployTarget,
        ),
        csp: pagePolicy(
          deployTarget,
          await Promise.all(DOCUMENT_SCRIPTS.map(scriptHash)),
        ),
        deploy: vercel({
          beforeFiles: BEFORE_FILES,
          beforeNotFound: BEFORE_NOT_FOUND,
        }),
      }),
      betterCssModules(),
      // 1つの設定は、設定ファイルのあるフォルダの下の CSS だけを layer に入れる。記事の部品の CSS は packages/blog の設定で入れる
      betterCssModules({
        config: fileURLToPath(
          import.meta.resolve('@repo/blog/better-css-modules.config.ts'),
        ),
      }),
      blogDemoScripts(readTsxDemos, bundleTsxDemo),
      blogReviewApi,
      demoAssetsCors,
      demoRunnerDev,
      buildTargets === null
        ? null
        : emitBrowserTargetsVersion(buildTargets.upstreamVersion),
    ],
    css: {
      transformer: 'lightningcss',
      ...(buildTargets === null
        ? {}
        : { lightningcss: { targets: buildTargets.targets.lightningcss } }),
    },
    build: buildTargets === null ? {} : { target: buildTargets.targets.build },
  };
};

export default defineConfig(config);
