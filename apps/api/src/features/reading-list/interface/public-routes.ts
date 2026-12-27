import { Hono } from 'hono';
import { etag } from 'hono/etag';
import { defineMiddleware } from 'hono/handler';

import { publicCacheControl } from '../../../shared/cache/public-cache-control.ts';
import { hasQuery, isReadMethod } from '../../../shared/http/read-request.ts';
import { READING_LIST_FEED_URL } from '../application/reading-list-url.ts';
import {
  getLatestReadingDay,
  getReadingList,
  getReadingListFeed,
  getReadingSummaries,
} from '../application/reading-list.ts';

const CACHE_CONTROL = publicCacheControl({ maxAge: 300, sMaxAge: 3600 });

// 公開の GET は query を 400 にするが、フィードは k8o.me の /reading-list/feed（self）として配り、
// 購読者やリーダーが付けた query でも取れなければならない。400 の前で query の無いその URL へ
// 戻す。戻した先は query を持たないので繰り返さない
export const redirectReadingListFeedQuery = defineMiddleware(
  async (c, next) => {
    if (isReadMethod(c.req.method) && hasQuery(c.req.url)) {
      c.header('Cache-Control', CACHE_CONTROL);
      return c.redirect(READING_LIST_FEED_URL, 308);
    }
    return next();
  },
);

export const readingListPublicRoutes = new Hono()
  .get('/', etag(), async (c) =>
    c.json(await getReadingList(Temporal.Now.instant()), 200, {
      'Cache-Control': CACHE_CONTROL,
    }),
  )
  .get('/summaries', etag(), async (c) =>
    c.json(await getReadingSummaries(Temporal.Now.instant()), 200, {
      'Cache-Control': CACHE_CONTROL,
    }),
  )
  .get('/latest', etag(), async (c) =>
    c.json(await getLatestReadingDay(Temporal.Now.instant()), 200, {
      'Cache-Control': CACHE_CONTROL,
    }),
  )
  .get('/feed', etag(), async (c) =>
    c.body(await getReadingListFeed(Temporal.Now.instant()), 200, {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': CACHE_CONTROL,
    }),
  );
