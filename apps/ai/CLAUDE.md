# apps/ai CLAUDE.md

Next.js は学習データと違う版なので、書く前に `node_modules/next/dist/docs/` の該当するガイドを読む。

## 会話（/chat）

- スレッドの間、system・tools の集合と定義・model・effort・thinking の設定を変えず、履歴は追記だけにする（編集・削除・regenerate の口を作らない）。thinking の署名と prompt cache がそれより前の内容に結び付き、変えると既存のスレッドの thinking が落ちる
- 会話の外から Claude に直させる口は `/chat?draft=` の書き出しだけにする。利用者の発言として送り、system・tools・履歴の形を変えない
- 出力を保存しない client の tool（`WITHHOLDS_OUTPUT`）には `toModelOutput` を付けない。次のターンでは置き換えた文で呼ばれる
- pause_turn で止まると実行は completed で終わり、返答は途中のまま残る。続きは利用者が頼む

## 費用と認証

- 課金のある route と server action は、どれも先頭で `getAllowedSession` を待つ
- preview は認証が OFF なので、ai のプロジェクトに Vercel Deployment Protection を併用して課金の開き戸にしない
- 同時に走る実行はどれも予約を通れるので、月の予算は「同時の実行数 × 1ステップ分」と、1ステップで並べた generate_* の分まで超えうる。歯止めは1時間の枠と、キーに紐づくサブスクの月のクレジット（ai 専用のキーや Console の支出上限は置いていない）
- 予算に入らないもの: preview の DB の利用、api の記事の要約（同じ `ANTHROPIC_API_KEY`）、中断やエラーのステップで欠けた usage

## web_search・web_fetch

- web_fetch が読む URL の出どころは、利用者の発言と web_search の結果に限る。client の tool の結果にはモデルの文と匿名の値が写り、読んだページのリンクまで選ばせると中身を外へ送れる。web_search の結果の中から選ばせるだけでも、1回に候補数の対数ビットずつ漏れる（塞ぐには web_search を出どころから外すか allowed_domains しかない）
- 検索語は Anthropic の検索の提供元に届く。お問い合わせの個人情報を検索語に入れさせる注入は、system の1行でしか止めていない
- Anthropic Console の組織設定で web search か web fetch を切ると、tools を送る要求がすべて 400 になりチャットが止まる
- PDF には `max_content_tokens` が効かず、何本も読むと文脈の上限を超えて 400 になり、次のターンも 409 になりうる。web_fetch は Anthropic の cache を返すことがあり、JavaScript で描くページは読めない
- `url_sources` の書き足しと title の補いは、上流が直ったら戻す。pnpm patch は Renovate の install を止めるので使わない

## 第三者の文と秘密

- 出力を保存しない tool でも入力は保存して毎ターン送るので、`list_browser_reports` の type には第三者の種別が残る。保存する tool の出力に、第三者が書ける項目を足さない
- `OWNER_API_TOKEN` と `GITHUB_READ_TOKEN` は、本番と preview で別の値を Vercel に Sensitive で置く（Sensitive でない値は prebuilt の `vercel pull` が依存のコードも動く runner に書き出す）。GitHub のトークンを turbo.json と workflow に足さず、`GITHUB_TOKEN` の名前を使わない
- ai は api の応答の形を実行時に確かめないので、オーナー API の口を変えるときは api を先にデプロイする

## 画面

- Next は stylesheet を head の先頭へ上げるので、配色の script を前に出せず、ちらつきは防げない。前へ出す細工は足さない
- 保存した spec は作ったときの catalog の形のまま。@k8ordo/ui を上げると、通らない要素は描かれず、消えた prop は落ちる
- img-src は self・data:・blob: だけなので、生成 UI の外の画像の Avatar は頭文字になる
- ログイン後に `notFound()` を呼ぶページは、generateMetadata で「見つかりません」の title を返す（root 以外の not-found は metadata を出せない）。公開ページの `notFound()` は stream が始まったあとなので、200 のまま noindex の 404 画面になる
- 公開ページ（`/s/[slug]`）は読み取りだけにし、server action を置かない。公開を取り消しても、Slack などの展開・開いたままの画面・保存した PDF は残る
- 一覧と履歴は DB を直に読むが、戻る・進むでは Next のクライアントキャッシュから戻るので、その間に足した生成物や版は出ない
- フォークの成功は Toast で知らせる（移った先ではフォーカスが body に落ち、読み上げられない）
