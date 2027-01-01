# k8o

k8oが作成したすべてのコンテンツを公開するウェブサイトです。

## クイックスタート

```bash
pnpm i --frozen-lockfile

# 環境変数設定（URLは https://<name>.k8o.localhost を使う。ポート番号は不要）
# main はルートの fnox.toml の main の profile から読むので、fnox が要る
cp apps/api/.env.example apps/api/.env.local

# ローカルHTTPS用のCA証明書をシステムに登録（初回のみ）
pnpm portless trust

# Nodeが portless の自己署名CAを信頼するよう環境変数を設定
# `drizzle-kit migrate` などの Node クライアントが https://*.localhost を叩く際に必要
# 永続化したい場合は ~/.zshrc などに追記する
export NODE_EXTRA_CA_CERTS=$HOME/.portless/ca.pem

# 開発サーバー起動（proxy + main/api + DB。DB は未起動なら起動・起動済みなら再利用）
pnpm run dev

# マイグレーション（pnpm dev 実行中に別ターミナルで実行。ローカルの DB の値は fnox の main の profile から読む）
fnox exec -P main -- pnpm run -F @repo/database migrate
```

### ローカルDB(turso)

ローカルの turso(libSQL) は `pnpm dev` 実行時に自動で立ち上がる（`packages/database/scripts/local-db.ts` / Node のネイティブTS実行）。

- DB が**未起動なら起動、起動済みなら再利用**（二重起動しない）
- `db.k8o.localhost` を 38787（`K8O_DB_PORT` で上書き可）に固定で割り当て、全 worktree が main checkout の `packages/database/local.db` を共有する
- DB を起動した `pnpm dev` を止めると DB も止まる。別 worktree の dev が使っていて落ちた時などは、気づいた人が `pnpm dev` か下記で立ち上げ直す

```bash
pnpm -F @repo/database dev        # 単発で turso を起動（停止は Ctrl-C）
pnpm -F @repo/database db:status   # 稼働状況の確認
```

## アーキテクチャ

**pnpm の workspace のモノレポ**:

- `apps/main` - k8o.me（自作の React フレームワーク k8ordo の static で書き出す）
- `apps/api` - Hono の API（api.k8o.me。Vercel Cron の同期など）
- `apps/demo-runner` - 記事の動く例で、読者が書き換えた js を動かすページ（k8o-demo.vercel.app。`packages/demo-sandbox` の定義を配るだけ）
- `packages/database` - k8o の DB（Drizzle ORM + Turso (libSQL)）
- `packages/baseline`・`packages/safe-fetch`・`packages/og`・`packages/date`・`packages/feed` - main と api で共有する処理。関心ごとにパッケージを分ける
- `packages/blog` - ブログの記事（MDX・画像・記事だけの部品）と、記事のファイルを読む関数。ページの枠と部品は `apps/main` に置く
- `packages/mdx-preset` - 記事の MDX に通す remark・rehype プラグインの preset（数式とコードハイライト）
- `packages/spin-sense` - 次に決まるマスが1つだけの、↑と↓のパズルを作る
- `packages/black-hole` - ページを重力レンズで曲げ、近づいた文字を飲み込むブラックホール
- `packages/code-highlight` - コードブロックにハイライトと注釈を付ける rehype プラグイン（Shiki のラッパー）
- `packages/code-editor` - 色を付けたコードを重ねて見せる、コードの入力欄
- `packages/demo-sandbox` - 記事の動く例を iframe で動かす仕組み。`apps/main` と `apps/demo-runner` で共有する。`src/host/` は記事のページで、`src/runner/` は実行ページで、`src/in-demo/` は例の中で動く
- `packages/talk-deck` - PDF から作るトークのデッキの形。作る側（`tools/media`）と読む側（`apps/main`）で共有する
- `packages/oxlint-plugin` - このリポジトリ固有の oxlint のカスタムルール
- `packages/typescript-config` - 共通の tsconfig
- `tools/media` - 画像を AVIF にし、トークの PDF をデッキにして上げる、手で流す道具
- `@k8ordo/ui` - UIコンポーネント ([npm](https://www.npmjs.com/package/@k8ordo/ui))

**apps/main の配置方針**:

`src/` のフォルダは、上から下へだけ読みます。逆向きの import は `k8o/src-folder-order` が止めます。

- `routes/` - k8ordo の route ファイル（`page.tsx`・`layout.tsx`・`route.ts` など）。記事は `packages/blog/src/articles/`
- `layout/` - ヘッダー・ドック・フッターなど、すべてのページを包む外枠
- `features/` - 機能ごとの部品と処理。`ui` / `interface` / `application` / `infrastructure` に分ける。別の機能を読む向きは `k8o/feature-order` の順に従う
- `components/` - 機能を知らない共通の部品
- `shared/` - アプリ内で横断利用する非UI共通処理

このほか、`build-config/` に Vite のプラグインと配信の設定、書き出したサイトの試験を置きます。

main だけが使う処理でも、アプリに依らず1つの仕組みとして説明できるもの（コードを書き換える入力欄など）は `packages/` に置きます。`cn` のような数行の純粋な関数は `shared/` に置きます。

DB のパッケージ（`@repo/database`）を import できるのは `apps/api` だけで、その中でも `features/*/infrastructure` と、小さな読み取りに限り `features/*/application` だけです。main はどこからも import せず、ビルドのときに `@repo/api/build-data` を呼びます。この境界は oxc のカスタムルール `k8o/database-import-boundary` で強制しています。

## 本番環境

- **Hosting**: [Vercel](https://vercel.com)
- **Database**: [Turso](https://turso.tech) (libSQL)
