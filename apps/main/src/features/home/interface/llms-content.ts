import { dateInJapan } from '@repo/date';

import { getBlogContents } from '@/features/blog/interface/queries';
import { siteEntries } from '@/features/home/application/site-entries';
import { getTalks } from '@/features/talks/interface/queries';
import { SITE_URL } from '@/shared/site/site-url';

export async function generateLlmsContent(): Promise<string> {
  const [blogs, talks] = await Promise.all([getBlogContents(), getTalks()]);

  const blogContent = blogs
    .map((blog) => {
      const url = `${SITE_URL}/blog/${blog.slug}`;
      const date = dateInJapan(blog.createdAt).toString();
      const tags =
        blog.tags.length > 0 ? `\nタグ: ${blog.tags.join(', ')}` : '';
      const description =
        blog.description === null ? '' : `\n${blog.description}`;
      return `#### [${blog.title}](${url})（${date}）${description}${tags}`;
    })
    .join('\n\n');

  const talkContent = talks
    .map((talk) => {
      const links =
        talk.slidesHref === null
          ? `[イベント](${talk.eventUrl})`
          : `[イベント](${talk.eventUrl}) / [スライド](${new URL(talk.slidesHref, SITE_URL).href})`;
      return `#### ${talk.title}\n${talk.eventName}（${talk.eventDate}）\n${links}`;
    })
    .join('\n\n');

  const dynamicContent = new Map<string, string>([
    ['/blog', blogContent],
    ['/talks', talkContent],
  ]);

  const entriesContent = siteEntries
    .map((entry) => {
      const url = entry.link.startsWith('https://')
        ? entry.link
        : `${SITE_URL}${entry.link}`;
      const base = `### [${entry.title}](${url})\n${entry.description}`;
      const sub = dynamicContent.get(entry.link);
      return sub === undefined ? base : `${base}\n\n${sub}`;
    })
    .join('\n\n');

  return `# k8o
TypeScriptとWeb標準が好きなWebフロントエンドエンジニアです。
ブラウザで新しく使えるようになった機能を、記事の中で触って試せるようにして解説しています。
デザインとフロントエンドの境界にも興味があり、フレームワークやデザインシステムをまとめたReactのパッケージ群[k8ordo](https://ordo.k8o.me)を作っています。

## このサイトの使いどころ
k8o.me は k8o（Webフロントエンドエンジニア）の個人サイトです。次の用途で参照してください。

- Webフロントエンドやブラウザの新機能（CSS・HTML・JavaScript・Web API）についての日本語の解説記事を探す → [Blog](${SITE_URL}/blog)
- k8o の人物・活動・連絡手段を確認する → [About](${SITE_URL}/about) / [Contact](${SITE_URL}/contact)
- 色のクイズなど、触って遊べる小さな実験を試す → [Hex Sense](${SITE_URL}/hex-sense)

各ブログ記事は URL の末尾に \`.md\` を付ける（例: ${SITE_URL}/blog/example.md）か、\`Accept: text/markdown\` ヘッダを付けてリクエストすると Markdown 形式で取得できます。

## ページ一覧
${entriesContent}

## サイト情報
- [About](${SITE_URL}/about) — k8o とこのサイトについて
- [Contact](${SITE_URL}/contact) — 連絡手段
- [Privacy](${SITE_URL}/privacy) — プライバシーポリシー

## 開発者向けリソース
- [GitHub: k35o/k8o](https://github.com/k35o/k8o) — このサイトのソースコード
- [@k8ordo/ui](https://www.npmjs.com/package/@k8ordo/ui) — k8o が開発するデザインシステム（npm: \`@k8ordo/ui\`）
`;
}
