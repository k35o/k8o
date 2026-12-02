# CLAUDE.md

k8oは個人ポートフォリオサイト。k8ordo の static（main）、Next.js App Router（ai）と Hono（api）の Turborepo モノレポ。ブログ(MDX)、トーク、Lab の小さな実験、AIツール群を提供する。

## コマンド

```bash
pnpm run dev                  # 開発（ローカルDB含む全パッケージ起動）
pnpm run dev --filter=main    # main と、main が読む api・ローカルDBだけ起動（--filter=@repo/api なら api とローカルDB）
pnpm run build
pnpm run check                # 型の生成 + Vite+ / OXC lint・format チェック + CSS Modules の検査（check:write で lint・format を自動修正）
pnpm run check:css            # CSS Modules の検査だけ（better-css-modules check）
pnpm run typegen              # route と CSS Modules の型を書く（lint の type-aware ルールが読む。check と type-check は先に流す）
pnpm run type-check
pnpm run ls-lint              # ファイル名規約チェック
pnpm run test                                             # 全テスト
pnpm run test --filter=main -- --project="features test"  # main の feature系のみ
pnpm run test --filter=main -- --project='storybook*'     # main の Storybookテストのみ
pnpm run -F main storybook    # Storybook起動 (port 6006)
pnpm run -F @repo/database migrate

# Visual Regression Testing (storybook-addon-vrt)
pnpm -F main run test:vrt        # Storyごとのスクリーンショット撮影（aiも同様）
pnpm -F main exec svrt compare   # ベースラインと比較してレポート生成
pnpm -F main exec svrt approve   # 変更を新しいベースラインとして承認
```

## モノレポ構成

```
apps/main/          → k8o.me（k8ordo の static）         → apps/main/CLAUDE.md
apps/api/           → Hono の API（api.k8o.me）          → apps/api/CLAUDE.md
apps/ai/            → AIツール群（ai.k8o.me）            → apps/ai/CLAUDE.md
packages/database/  → k8o の DB（Drizzle ORM + Turso）  → packages/database/CLAUDE.md
packages/ai-database/ → ai の DB（認証と ai_*）        → packages/ai-database/CLAUDE.md
packages/helpers/   → 共有ユーティリティ                  → packages/helpers/CLAUDE.md
packages/talk-deck/ → PDF から作るトークのデッキの形       → packages/talk-deck/CLAUDE.md
packages/typescript-config・code-highlight → 共有設定・コードハイライト
packages/mdx-preset/ → main の MDX に通す remark・rehype の preset（数式・コードハイライト）と数式の CSS
packages/oxlint-plugin/ → リポジトリ固有のoxlintカスタムルール（k8o/*）
tools/media/        → 外の素材を取り込む、手で流す道具（画像の AVIF 化・PDF のデッキ化） → tools/media/CLAUDE.md
```

各 app / package 固有の規約は、対応する `CLAUDE.md` を参照すること。

main は k8o の DB を直に読まず、ビルドで api の `@repo/api/build-data` の関数を呼ぶ。DB のパッケージ（k8o の DB は `@repo/database`、ai の DB は `@repo/ai-database`）を直接 import するのは `apps/*/src/features/*/infrastructure/` を基本とし、小さい読み取りに限り `features/*/application` に置いてもよい。書き込みや外部接続の詳細は infrastructure へ切り出す。route と部品（ai の `app/`、main の `routes/`・`components/`）や `features/*/interface` から直接読まない。例外として `@repo/ai-database/auth` だけは ai の `shared/auth` から import してよい（認証の実装の置き場で、セッションを確かめるゲートと Better Auth の route handler が Better Auth のインスタンスを読む）。この層境界は oxc カスタムルール `k8o/database-import-boundary` で機械的に強制される（application を小さな読み取りに留める質の部分はレビューで担保する）。drizzle の演算子（`eq` / `and` / `count` など）も各 DB パッケージの `/orm`（`@repo/database/orm` など）から import し、apps は drizzle-orm に直接依存しない（`no-restricted-imports` で強制）。

features の層（`interface`・`application`・`infrastructure`）をまたぐ import は向きを限る。features の外（ai の `app/`、main の `routes/`・`components/`・`shared/`、api の `src` 直下）からは `features/*/interface` だけを読む。同じ feature の中は `interface` → `application` → `infrastructure` の向きにだけ読む。`interface` は `infrastructure` を直に読まず `application` を通し、`application` は `interface` を読まない。`infrastructure` は feature を問わず `application` と `interface` を読まない。別の feature は `interface` と `application` を読めるが、`infrastructure` は読まない。テストと Story は対象外。oxc カスタムルール `k8o/feature-layer-boundary` で機械的に強制される。

## コーディング規約

- `type` を使う（`interface` は使わない。module augmentation の `.d.ts` は例外）。`enum` 禁止。いずれもOXCで強制
- `any` 禁止、戻り値型は明示、`forEach` 禁止（`for...of` を使う）
- ファイル名はすべてkebab-case（ls-lintで検証）
- コメント・テスト記述は日本語を推奨

## テスト戦略

| 対象 | 手法 | 場所 |
|------|------|------|
| Helpers | In-source testing (`if (import.meta.vitest)`) | `packages/helpers/src/**/*.ts` |
| Components | Storybook stories + play関数 | `apps/main/src/components/**/*.stories.tsx` |
| Features | Vitest unit tests | `apps/main/src/features/**/*.test.ts` |
| Shared | Vitest unit tests | `apps/main/src/shared/**/*.test.ts` |

`describe` は「正常系 / 異常系 / エッジケース」でグループ化する。ブラウザの挙動確認には `/agent-browser` スキルを使うこと。

## UI共通（apps/main・apps/ai）

- スタイルは CSS Modules。コンポーネントの隣に `<name>.module.css`（Story の飾りは `<name>.stories.module.css`）を置き、`styles.root` のドット記法で参照する。型は `__generated__/` に生成される（`next typegen` / `better-css-modules generate`）
- 値は @k8ordo/ui のトークンだけを使う（`color: var(--color-fg-base)` ○ / `color: #333` ×、`padding: calc(var(--spacing) * 4)` ○ / `padding: 16px` ×）。`better-css-modules check`（`pnpm run check:css`）が生の値・未使用クラス・`:global` などを機械的に弾く。無効化コメントは `/* better-css-modules-disable-next-line <rule> -- 理由 */` の形で理由を必須にする
- 状態は `data-*` / `aria-*` 属性にして `&[data-active='true']` で書く。ダークは色トークン（必要なら `light-dark()`）で表し、変形など色以外だけ `:root[class~='dark'] &`（`.dark &` は CSS Modules がローカル化するので効かない）。縦書きは `@container style(--writing: vertical)`。ブレークポイントは `@media (width >= 40rem)`（sm）/ `48rem` / `64rem` / `80rem`
- Storybook は `apps/main` と `apps/ai` にあり、ルートには無い。Storybook のコマンドは、触るアプリのディレクトリで `pnpm exec storybook …` として実行する
- 部品や props を選ぶ前に `storybook skills component-docs` を実行し、その指示に従う。@k8ordo/ui の部品も composition で引ける。足りないときは各appの `node_modules/@k8ordo/ui/docs/` を読み、どこにも無い props は推測で使わずユーザーに確認する
- Story を書く・変える前に `storybook skills write-stories` を実行して従う。UI を変えたあとは `storybook tools test run --changed` で確かめる
- 変えた部品を見せてと頼まれたら、`storybook skills ui-review` に従う（開発サーバーが要る）

## PRレビュー対応

bot（k8o-bot など自動レビュアー）の inline コメントには**返信しない**。返信するとさらに自動レビューが走りノイズが増える。修正コミットのpushだけで対応し、スレッドの解決は人間が判断する。人間レビュアーへのreplyは通常どおりでよい。

## 秘密（fnox）

k8o でしか使わない秘密は、ルートの `fnox.toml` に age で暗号化してコミットする。age の provider はグローバル設定のものを使う。

- 追加・更新はリポジトリ直下で `fnox set -P bot -p age <KEY>` を実行し、値は stdin で渡す。サブディレクトリで実行すると、そこに新しい `fnox.toml` ができる
- `fnox edit` は使わない。編集後のファイルだけで再暗号化するので、providers を持たないこのファイルでは値が平文で書き戻される
- グローバル設定に同名のエントリがあると、その `default`（平文）が持ち越されて書き込まれる。先に `fnox remove -g` で消す
- コミット前に、bot の profile のエントリが `provider = "age"` を持ち `default` を持たないことを確かめる。確かめるときに値を表示しない
- main の profile は秘密ではない手元の値（`apps/main/CLAUDE.md` の環境変数）なので、ファイルを直に編集して `default` で平文に置く。秘密をここに足さない
- `fnox set` は `KEY= { ... }` の形で書き戻し、`vp check` のフォーマット検査に落ちる。コミット前に `pnpm run check:write` を通す
- グローバルの age の recipients や identity を入れ替えるときは、古い identity を捨てる前にリポジトリ直下で `fnox reencrypt -P bot` を実行してコミットする。リポジトリの外で実行しても、この `fnox.toml` は対象にならない

## Git Hooks (vite-plus)

`vp config` が `.vite-hooks/_` にディスパッチャを生成し `core.hooksPath` を切り替える。pnpm install からは呼ばれないので、手で実行する。

- **pre-commit**: `vp staged`（`vite.config.ts` の `staged` ブロックに従い `vp check --fix` を実行、fixedは自動stage） + `pnpm run ls-lint`
- **pre-push**: `vp check`
