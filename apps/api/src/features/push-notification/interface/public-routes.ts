import { Hono } from 'hono';

import { publicCacheControl } from '../../../shared/cache/public-cache-control.ts';
import { getPublicPushLogs } from '../application/public-push-logs.ts';

export const pushLogPublicRoutes = new Hono().get('/', async (c) =>
  c.json(await getPublicPushLogs(), 200, {
    'Cache-Control': publicCacheControl({ maxAge: 60, sMaxAge: 600 }),
  }),
);
