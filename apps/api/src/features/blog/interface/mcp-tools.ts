import { field } from '@k8ordo/field';
import { toStandardSchema } from '@k8ordo/field/standard';
import type { McpServer } from '@modelcontextprotocol/server';

import {
  pageInput,
  pageSizeInput,
} from '../../../shared/mcp/pagination-input.ts';
import { READ_ONLY_TOOL_ANNOTATIONS } from '../../../shared/mcp/read-only-annotations.ts';
import { listBlogStats } from '../application/list-blog-stats.ts';

export const registerBlogTools = (server: McpServer): void => {
  server.registerTool(
    'list_blog_stats',
    {
      title: 'ブログの記事ごとの記録',
      description:
        'ブログ記事を公開状態・閲覧数・フィードバック件数・タグ付きで返す。status で公開済み/下書きに絞り、sort で作成日順か閲覧数順を選ぶ。',
      inputSchema: toStandardSchema(
        field.object({
          status: field.enum(['all', 'published', 'draft'], { default: 'all' }),
          sort: field.enum(['recent', 'views'], { default: 'recent' }),
          page: pageInput,
          pageSize: pageSizeInput(50, 20),
        }),
      ),
      outputSchema: toStandardSchema(
        field.object({
          total: field.number(),
          items: field.list(
            field.object({
              slug: field.string(),
              published: field.boolean(),
              createdAt: field.string(),
              views: field.number(),
              feedbackCount: field.number(),
              tags: field.list(field.string()),
            }),
          ),
        }),
      ),
      annotations: READ_ONLY_TOOL_ANNOTATIONS,
    },
    async (input) => ({ structuredContent: await listBlogStats(input) }),
  );
};
