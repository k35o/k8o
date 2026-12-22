import { field } from '@k8ordo/field';
import { toStandardSchema } from '@k8ordo/field/standard';
import type { McpServer } from '@modelcontextprotocol/server';

import { READ_ONLY_TOOL_ANNOTATIONS } from '../../../shared/mcp/read-only-annotations.ts';
import { toolResult } from '../../../shared/mcp/tool-result.ts';
import {
  ARTICLE_SOURCE_TYPES,
  listArticleSources,
} from '../application/article-sources.ts';

export const registerReadingListTools = (server: McpServer): void => {
  server.registerTool(
    'list_article_sources',
    {
      title: 'reading-list の記事ソース一覧',
      description:
        'reading-list が毎日記事を取り込むソースを登録順に返す。type は feed（RSS・Atom）、browser-releases（browser-compat-data の版の一覧）、devsite-blog（developer.chrome.com・web.dev のブログの一覧）、github-releases（GitHub のリリースのマイナー以上の版。URL のフラグメントはタグの頭）のどれか。ソースはマイグレーションで足す。',
      inputSchema: toStandardSchema(field.object({})),
      outputSchema: toStandardSchema(
        field.object({
          sources: field.list(
            field.object({
              id: field.number({ required: true }),
              title: field.string(),
              url: field.string(),
              type: field.enum(ARTICLE_SOURCE_TYPES, { required: true }),
              createdAt: field.string(),
            }),
          ),
        }),
      ),
      annotations: READ_ONLY_TOOL_ANNOTATIONS,
    },
    async () => toolResult(await listArticleSources()),
  );
};
