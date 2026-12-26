import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    entry: ['src/index.ts'],
    platform: 'node',
    format: 'esm',
    // ワークスペースのパッケージは exports が .ts を指しており、.ts を .js に変えて載せる
    // Vercel の関数からは読めない。ライブラリは、外に残すと関数が立ち上がるたびに数百の
    // ファイルを読んで遅くなる。どちらも束ねるが、Vercel は from 'hono' と書かれたファイルを
    // 入口として探すので、hono だけは外に残す
    deps: { alwaysBundle: [/^(?!hono(?:\/|$))/u], onlyBundle: false },
    // ライブラリの中の動的な import でファイルが分かれると、index.mjs は再 export だけに
    // なって hono の import が消え、Vercel が入口を見つけられない
    outputOptions: { codeSplitting: false },
    // package.json の exports（types）は main に公開ルートの型を渡すためのもので、
    // tsdown はそれを見て型も出そうとする。デプロイする dist に型は要らない
    dts: false,
  },
});
