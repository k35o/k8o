import { originValidationResponse } from '@modelcontextprotocol/server';
import { Hono } from 'hono';

import { browserSupportCronRoutes } from './features/browser-support/interface/cron-routes';
import { readingListCronRoutes } from './features/reading-list/interface/cron-routes';
import { mcpHandler } from './mcp';
import { ownerRoutes } from './owner';
import { publicRoutes } from './public';
import { requireBearerSecret } from './shared/auth/require-bearer-secret';

const app = new Hono()
  .use('/cron/*', requireBearerSecret('CRON_SECRET'))
  .use('/mcp', requireBearerSecret('MCP_TOKEN', 'MCP_TOKEN_CLAUDE_AI'))
  .use(
    '/owner/*',
    requireBearerSecret('OWNER_API_TOKEN_AI', 'OWNER_API_TOKEN_AI_PREVIEW'),
  )
  .route('/cron/sync-articles', readingListCronRoutes)
  .route('/cron/sync-browser-support', browserSupportCronRoutes)
  .route('/', publicRoutes)
  .route('/', ownerRoutes)
  // MCP 仕様が Origin の検証を求めるが SDK のハンドラは自前で検証しないため、前段で
  // ブラウザからの呼び出し（Origin 付き）を拒否する。Claude Code は Origin を送らない
  .all(
    '/mcp',
    (c) =>
      originValidationResponse(c.req.raw, []) ?? mcpHandler.fetch(c.req.raw),
  )
  .notFound((c) => c.json({ ok: false, error: 'not_found' } as const, 404));

export default app;
