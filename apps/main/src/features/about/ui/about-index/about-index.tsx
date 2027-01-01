import { href } from '@k8ordo/framework';
import { Anchor, Heading, Stack } from '@k8ordo/ui';
import type { FC } from 'react';

import styles from './about-index.module.css';

export const AboutIndex: FC = () => (
  <div className={styles.root}>
    <Stack gap="xl">
      <Heading level="h2">About</Heading>
      <section className={styles.section}>
        <Heading level="h3">k8oについて</Heading>
        <p className={styles.paragraph}>
          TypeScriptとWeb標準が好きなWebフロントエンドエンジニアです。ブラウザで新しく使えるようになった機能を、記事の中で触って試せるようにして解説しています。デザインとフロントエンドの境界にも興味があり、フレームワークやデザインシステムをまとめたReactのパッケージ群
          <Anchor href="https://ordo.k8o.me" openInNewTab>
            k8ordo
          </Anchor>
          を作っています。
        </p>
      </section>
      <section className={styles.section}>
        <Heading level="h3">このサイトについて</Heading>
        <p className={styles.paragraph}>
          k8o.meは、k8oの書いた記事と作ったものをまとめた個人サイトです。
        </p>
        <ul className={styles.list}>
          <li>
            <Anchor href={href('/blog')}>Blog</Anchor>
            ：ブラウザの新しい機能とWebフロントエンドの解説記事です。
            <Anchor href={href('/tags')}>タグ</Anchor>からも探せます。
          </li>
          <li>
            <Anchor href={href('/talks')}>Talks</Anchor>
            ：登壇のスライドと解説記事です。スライドはこのサイトで読めます。
          </li>
          <li>
            <Anchor href={href('/artifacts')}>Artifacts</Anchor>
            ：自作のライブラリやツール、設定です。
          </li>
          <li>
            <Anchor href={href('/reading-list')}>Readings</Anchor>
            ：AIとWebフロントエンドまわりで読んだ記事です。
          </li>
          <li>
            Lab：色を見てHexコードを当てる
            <Anchor href={href('/hex-sense')}>Hex Sense</Anchor>
            、↑か↓に決まるマスを見つける
            <Anchor href={href('/spin-sense')}>Spin Sense</Anchor>
            、へらで絵の具をのせて描く
            <Anchor href="https://matiere.k8o.me" openInNewTab>
              matière
            </Anchor>
            、Webの機能のブラウザ対応を追う
            <Anchor href={href('/browser-support')}>Browser Support</Anchor>
            、このサイトの文字を曲げて飲み込む
            <Anchor href={href('/black-hole')}>Black Hole</Anchor>
            があります。
          </li>
        </ul>
        <p className={styles.paragraph}>
          ブログの更新は
          <Anchor href="/blog/feed" openInNewTab>
            RSS
          </Anchor>
          で受け取れます。このサイトもk8ordoで作っていて、ソースコードは
          <Anchor href="https://github.com/k35o/k8o" openInNewTab>
            GitHub
          </Anchor>
          で公開しています。
        </p>
      </section>
      <section className={styles.section}>
        <Heading level="h3">発信している場所</Heading>
        <p className={styles.paragraph}>
          日々の気づきは
          <Anchor href="https://x.com/k8ome" openInNewTab>
            X
          </Anchor>
          に、開発の記録は
          <Anchor href="https://github.com/k35o" openInNewTab>
            GitHub
          </Anchor>
          に残しています。連絡は
          <Anchor href={href('/contact')}>Contact</Anchor>
          のページから受け付けています。
        </p>
      </section>
    </Stack>
  </div>
);
