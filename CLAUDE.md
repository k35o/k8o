# CLAUDE.md

k8o の個人サイトのモノレポ（pnpm の workspace）。app・package に固有の決まりは、あればその中の CLAUDE.md にある。層や import の境界、ファイル名、CSS の値などの機械的な決まりは lint・型・テストが止めるので、`pnpm run check`・`pnpm run type-check`・`pnpm run test` を通す。

## コード

- 戻り値型は明示する
- コメントとテストの題は日本語で書く
- features の application で DB を読むのは小さな読み取りだけにし、外への接続は infrastructure に置く
- 共有の処理のパッケージ（baseline・safe-fetch・og・date・feed）には、アプリ固有の処理、UI の部品、資格情報の要る外への接続を置かない

## テスト

- 期待値は、実装の出力を写さず、依頼・Issue・仕様から決めて書く。仕様から決まらないときはユーザーに聞く
- 1件を選ぶ・直す・消す処理では、似た別の行や要素も並べ、そちらが変わらないことまで見る
- 足した・直したテストは、見ている実装を1か所壊し、落ちるのを見てから終える。落ちなければ確かめ方を直す
- 今あるテストを消す・期待値を変えるのは、仕様が変わったか、同じことを見るテストがほかにあるときだけにし、どちらなのかをコミットに書く

## UI（apps/main）

- ダークは色トークン（必要なら `light-dark()`）で表し、色以外の変形だけを `:root[data-color-scheme='dark'] &` と、固定していないときの `@media (prefers-color-scheme: dark) { :root:not([data-color-scheme]) & }` の両方で書く。縦書きは `@container style(--writing: vertical)` で書く
- Storybook は apps/main にある。部品や props を選ぶ前に、そこで `pnpm exec storybook skills component-docs` を実行して従う。どこにも無い props は推測で使わずユーザーに聞く
- Story を書く・変える前に `pnpm exec storybook skills write-stories` を実行して従い、UI を変えたあとは `pnpm exec storybook tools test run --changed` で確かめる。変えた部品を見せてと頼まれたら `storybook skills ui-review` に従う
- ブラウザの挙動は `/agent-browser` スキルで確かめる

## 秘密（fnox）

k8o でしか使わない秘密は、ルートの `fnox.toml` の bot の profile に age で暗号化してコミットする（平文や `default` の混入は CI が落とす）。

- 足すときはリポジトリ直下で `fnox set -P bot -p age <KEY>` を実行し、値は stdin で渡す。サブディレクトリで実行すると、そこに新しい `fnox.toml` ができる
- グローバル設定に同名の項目があると、その `default`（平文）が持ち越される。先に `fnox remove -g` で消す
- main の profile は秘密ではない手元の値なので、直に編集して `default` の平文で置く。秘密をここに足さない
- グローバルの age の identity を入れ替えるときは、古い identity を捨てる前にリポジトリ直下で `fnox reencrypt -P bot` を実行してコミットする

## Git hooks

`vp config` を手で流して入れる（pnpm install からは呼ばれない）。
