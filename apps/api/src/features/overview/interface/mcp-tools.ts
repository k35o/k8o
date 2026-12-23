import { field } from '@k8ordo/field';
import { toStandardSchema } from '@k8ordo/field/standard';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

import { READ_ONLY_TOOL_ANNOTATIONS } from '../../../shared/mcp/read-only-annotations.ts';
import { toolResult } from '../../../shared/mcp/tool-result.ts';
import { getOverview } from '../application/get-overview.ts';

export const registerOverviewTools = (server: McpServer): void => {
  server.registerTool(
    'get_overview',
    {
      title: 'k8o の概要',
      description:
        'ブログの公開数と総閲覧数、お問い合わせとブログへのフィードバックの合計件数と最新の受信日時、Web Push の購読数と直近の送信結果、reading-list の記事数とソース数と直近90日の要約の状況（要約の対象で未要約の数と、そのうち試行の上限に達してあきらめた数。フィードの項目の本文が短く要約しない記事は、どちらにも数えない）、browser-support の取り込み状況と直近5件の警報（同期の異常や、持ち主が手を入れる変化）をまとめて返す。',
      inputSchema: toStandardSchema(field.object({})),
      outputSchema: z.object({
        blogs: z.object({
          published: z.number(),
          drafts: z.number(),
          totalViews: z.number(),
        }),
        inquiries: z.object({
          total: z.number(),
          latestReceivedAt: z.string().nullable(),
        }),
        push: z.object({
          subscribers: z.number(),
          lastSend: z
            .object({
              sentAt: z.string(),
              succeeded: z.number(),
              failed: z.number(),
            })
            .nullable(),
        }),
        readingList: z.object({
          articles: z.number(),
          sources: z.number(),
          latestPublishedAt: z.string().nullable(),
          unsummarized: z.number(),
          summaryGaveUp: z.number(),
        }),
        browserSupport: z.object({
          dataset: z
            .object({ upstreamVersion: z.string(), ingestedAt: z.string() })
            .nullable(),
          lastRun: z
            .object({
              result: z.string(),
              trigger: z.string(),
              createdAt: z.string(),
            })
            .nullable(),
          recentAlerts: z.array(
            z.object({
              title: z.string(),
              body: z.string(),
              createdAt: z.string(),
            }),
          ),
        }),
      }),
      annotations: READ_ONLY_TOOL_ANNOTATIONS,
    },
    async () => toolResult(await getOverview()),
  );
};
