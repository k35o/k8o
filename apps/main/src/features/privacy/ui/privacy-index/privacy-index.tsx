import { href } from '@k8ordo/framework';
import { Anchor, Heading, Stack } from '@k8ordo/ui';
import type { FC } from 'react';

import styles from './privacy-index.module.css';

export const PrivacyIndex: FC = () => (
  <div className={styles.root}>
    <Stack gap="xl">
      <Heading level="h2">プライバシーポリシー</Heading>
      <p className={styles.paragraph}>
        本ページでは、k8oが運営する個人サイトk8o.me（以下、当サイト）における利用者情報の取り扱いを説明します。
      </p>
      <section className={styles.section}>
        <Heading level="h3">アクセス解析</Heading>
        <p className={styles.paragraph}>
          当サイトは、利用状況の把握とコンテンツ改善のために次のアクセス解析ツールを使用しています。いずれの計測でも、運営者が個人を特定することはありません。
        </p>
        <ul className={styles.list}>
          <li>
            Google
            Analytics：Cookieを使用してアクセス情報を収集します。収集される情報や仕組みは
            <Anchor
              href="https://policies.google.com/technologies/partner-sites"
              openInNewTab
            >
              Googleのポリシーと規約
            </Anchor>
            を参照してください。
          </li>
          <li>
            Vercel Speed
            Insights：Cookieを使用せず、ページのパフォーマンス指標を匿名で収集します。
          </li>
        </ul>
        <p className={styles.paragraph}>
          これらのツールとは別に、記事が表示された回数を、記事ごとに日別と累計で数えています。保存するのは記事、日付、回数で、だれが見たかを示す情報は保存しません。
        </p>
      </section>
      <section className={styles.section}>
        <Heading level="h3">お問い合わせとフィードバックで取得する情報</Heading>
        <p className={styles.paragraph}>
          サイト内のお問い合わせフォームでは、入力されたメッセージ本文と送信日時を保存します。記事のフィードバックでは、役に立ったかどうかの選択とコメントを、対象の記事、送信日時とともに保存します。どちらも、氏名やメールアドレスなどの個人情報は収集しません。保存した内容は、お問い合わせへの対応とサイト改善の目的にのみ使用します。メールやGitHub
          Issueで連絡をもらった場合も、その内容を対応以外の目的に使用することはありません。
        </p>
      </section>
      <section className={styles.section}>
        <Heading level="h3">エラーの記録</Heading>
        <p className={styles.paragraph}>
          ページの表示中にエラーが起きたときは、ページのURLと、エラーの名前、メッセージ、発生箇所（スタックトレース）などを保存します。当サイトのセキュリティ設定に反する読み込みや処理をブラウザが報告したときは、ページのURLと報告の内容を保存します。報告の内容には、直前に見ていたページのURL、対象になった読み込み先のURL、コードの一部などが含まれることがあります。
        </p>
        <p className={styles.paragraph}>
          どちらも、受け取った日時とともに保存します。保存するURLには、サイト内の検索に入力した言葉が含まれることがあります。これらの記録は、サイトの不具合を調べて直すために使用します。
        </p>
      </section>
      <section className={styles.section}>
        <Heading level="h3">広告について</Heading>
        <p className={styles.paragraph}>
          当サイトは広告を掲載していません。第三者の広告配信サービスに利用者の情報を提供することもありません。
        </p>
      </section>
      <section className={styles.section}>
        <Heading level="h3">本ポリシーの変更</Heading>
        <p className={styles.paragraph}>
          使用するツールの追加や変更があった場合は、本ページの内容を更新して告知します。本ポリシーについての質問は
          <Anchor href={href('/contact')}>Contact</Anchor>
          に記載の手段で連絡してください。
        </p>
        <p className={styles.enacted}>制定日: 2026年8月24日</p>
        <p className={styles.enacted}>改定日: 2026年12月30日</p>
      </section>
    </Stack>
  </div>
);
