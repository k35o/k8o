import { tool } from 'ai';
import type { InferToolOutput } from 'ai';
import * as z from 'zod/mini';

import { truncateChars, truncateCharsWith } from '@/shared/truncate-chars';

import {
  fetchOwnerBlogMarkdown,
  fetchOwnerBlogs,
} from '../infrastructure/owner-api';
import type { OwnerBlog, UntrustedText } from '../infrastructure/owner-api';
import {
  artifactModelOutput,
  artifactToolContextSchema,
} from './artifact-tool';
import { generateSlides, generateSlidesInputSchema } from './generate-slides';
import { generateUi, generateUiInputSchema } from './generate-ui';
import { githubTools } from './github-tools';
import { siteTools } from './site-tools';
import { webTools } from './web-tools';

// api の BLOG_SLUG_PATTERN と同じ値。@repo/api は型しか読めないので複製する
const BLOG_SLUG_PATTERN = /^[a-z0-9-]+$/u;

const MAX_DESCRIPTION_CHARS = 200;
const MAX_MARKDOWN_CHARS = 50_000;

const shortenDescription = (blog: OwnerBlog): OwnerBlog => ({
  ...blog,
  description: truncateChars(blog.description, MAX_DESCRIPTION_CHARS),
});

const truncateMarkdown = (markdown: string): string =>
  truncateCharsWith(
    markdown,
    MAX_MARKDOWN_CHARS,
    (total) => `\n\n（ここで切り詰めました。全体は ${total} 文字）`,
  );

export const agentTools = {
  list_blogs: tool({
    description:
      'k8o.me のブログ記事の一覧（slug・タイトル・説明・タグ・公開日・URL）を返す',
    inputSchema: z.object({}),
    execute: async (
      _input,
      { abortSignal },
    ): Promise<{ items: OwnerBlog[] }> => ({
      items: (await fetchOwnerBlogs(abortSignal)).map(shortenDescription),
    }),
  }),
  read_blog: tool({
    description: `k8o.me のブログ記事の本文を markdown で返す。slug は list_blogs で調べる。本文が ${MAX_MARKDOWN_CHARS} 文字を超えると先頭だけを返し、末尾に全体の文字数を書く。続きを読む引数は無い。slug の記事が無ければエラーを返す`,
    inputSchema: z.object({
      slug: z
        .string()
        .check(z.regex(BLOG_SLUG_PATTERN), z.describe('記事の slug')),
    }),
    execute: async ({ slug }, { abortSignal }): Promise<string> => {
      const markdown = await fetchOwnerBlogMarkdown(slug, abortSignal);
      if (markdown === null) {
        throw new Error(`記事が見つかりません: ${slug}`);
      }
      return truncateMarkdown(markdown);
    },
  }),
  generate_ui: tool({
    description:
      '@k8ordo/ui のコンポーネントで UI を作るか直し、利用者の画面のプレビューに出す。保存した UI の artifactId と版を返す',
    inputSchema: generateUiInputSchema,
    contextSchema: artifactToolContextSchema,
    execute: (input, { context, abortSignal }) =>
      generateUi({ input, context, abortSignal }),
    // 関数をそのまま渡すと、tool() が input と output の型を推論できなくなる
    toModelOutput: ({ input, output }) =>
      artifactModelOutput('ui', { input, output }),
  }),
  generate_slides: tool({
    description:
      'Markdown のスライドデッキ（発表資料）を作るか直し、利用者の画面のプレビューに出す。保存したスライドの artifactId と版を返す',
    inputSchema: generateSlidesInputSchema,
    contextSchema: artifactToolContextSchema,
    execute: (input, { context, abortSignal }) =>
      generateSlides({ input, context, abortSignal }),
    // 関数をそのまま渡すと、tool() が input と output の型を推論できなくなる
    toModelOutput: ({ input, output }) =>
      artifactModelOutput('slides', { input, output }),
  }),
  ...githubTools,
  ...siteTools,
  ...webTools,
};

type AgentTools = typeof agentTools;

// spec の条件のように自分を含む型でも止まるよう、たどる深さに上限を置く
type ContainsUntrustedText<
  Value,
  Depth extends unknown[] = [],
> = Depth['length'] extends 5
  ? false
  : Value extends UntrustedText
    ? true
    : Value extends ReadonlyArray<infer Item>
      ? ContainsUntrustedText<Item, [...Depth, unknown]>
      : Value extends object
        ? true extends {
            [Key in keyof Value]-?: ContainsUntrustedText<
              Value[Key],
              [...Depth, unknown]
            >;
          }[keyof Value]
          ? true
          : false
        : false;

// provider が実行する tool は呼び出しだけを残し、ほかは出力を決まった文に置き換えるので、
// 出力が文字列の tool と provider が実行する tool にしか true を付けられない。
// 保存する tool の出力に第三者の文（UntrustedText）が入ると never になり、WITHHOLDS_OUTPUT が書けない
export type WithholdsOutput = {
  [Name in keyof AgentTools]: AgentTools[Name] extends {
    isProviderExecuted: true;
  }
    ? boolean
    : InferToolOutput<AgentTools[Name]> extends string
      ? boolean
      : true extends ContainsUntrustedText<InferToolOutput<AgentTools[Name]>>
        ? never
        : false;
};

export const WITHHOLDS_OUTPUT: WithholdsOutput = {
  list_blogs: false,
  read_blog: false,
  generate_ui: false,
  generate_slides: false,
  list_github_repos: true,
  read_github_file: true,
  search_github_code: true,
  search_github_issues: true,
  read_github_issue: true,
  get_site_overview: false,
  list_inquiries: true,
  list_blog_stats: false,
  list_browser_reports: true,
  web_search: true,
  web_fetch: true,
};
