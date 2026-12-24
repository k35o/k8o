import { field } from '@k8ordo/field';
import { toStandardSchema } from '@k8ordo/field/standard';
import type { McpServer } from '@modelcontextprotocol/server';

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
      outputSchema: toStandardSchema(
        field.object({
          blogs: field.object({
            published: field.number({ required: true }),
            drafts: field.number({ required: true }),
            totalViews: field.number({ required: true }),
          }),
          inquiries: field.object({
            total: field.number({ required: true }),
            latestReceivedAt: field.nullable(field.string()),
          }),
          push: field.object({
            subscribers: field.number({ required: true }),
            lastSend: field.nullable(
              field.object({
                sentAt: field.string(),
                succeeded: field.number({ required: true }),
                failed: field.number({ required: true }),
              }),
            ),
          }),
          readingList: field.object({
            articles: field.number({ required: true }),
            sources: field.number({ required: true }),
            latestPublishedAt: field.nullable(field.string()),
            unsummarized: field.number({ required: true }),
            summaryGaveUp: field.number({ required: true }),
          }),
          browserSupport: field.object({
            dataset: field.nullable(
              field.object({
                upstreamVersion: field.string(),
                ingestedAt: field.string(),
              }),
            ),
            lastRun: field.nullable(
              field.object({
                result: field.string(),
                trigger: field.string(),
                createdAt: field.string(),
              }),
            ),
            recentAlerts: field.list(
              field.object({
                title: field.string(),
                body: field.string(),
                createdAt: field.string(),
              }),
            ),
          }),
        }),
      ),
      annotations: READ_ONLY_TOOL_ANNOTATIONS,
    },
    async () => toolResult(await getOverview()),
  );
};
