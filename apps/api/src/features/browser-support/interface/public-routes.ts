import { field } from '@k8ordo/field';
import { toStandardSchema } from '@k8ordo/field/standard';
import { Hono } from 'hono';

import { publicCacheControl } from '../../../shared/cache/public-cache-control.ts';
import { validate } from '../../../shared/http/validate.ts';
import { getBrowserSupportHealth } from '../application/browser-support-health.ts';
import {
  findFeatureStatus,
  getBrowserSupportRecentChanges,
  getBrowserSupportSnapshot,
} from '../application/browser-support-snapshot.ts';

const CACHE_HEADERS = {
  'Cache-Control': publicCacheControl({ maxAge: 300, sMaxAge: 3600 }),
};

const featureParamSchema = toStandardSchema(
  field.object({
    featureId: field.string({
      required: true,
      pattern: String.raw`[a-z0-9\-]{1,100}`,
    }),
  }),
);

export const browserSupportPublicRoutes = new Hono()
  .get('/', async (c) =>
    c.json(
      await getBrowserSupportSnapshot(Temporal.Now.instant()),
      200,
      CACHE_HEADERS,
    ),
  )
  .get('/recent-changes', async (c) =>
    c.json(
      await getBrowserSupportRecentChanges(Temporal.Now.instant()),
      200,
      CACHE_HEADERS,
    ),
  )
  .get(
    '/features/:featureId',
    validate('param', featureParamSchema),
    async (c) => {
      const feature = await findFeatureStatus(c.req.valid('param').featureId);
      // 無いことはデータで決まる答えなので、200 と同じだけ CDN に持たせ、DB に届かせない
      if (feature === null) {
        return c.json(
          { ok: false, error: 'not_found' } as const,
          404,
          CACHE_HEADERS,
        );
      }
      return c.json({ feature }, 200, CACHE_HEADERS);
    },
  )
  .get('/health', async (c) => {
    const health = await getBrowserSupportHealth(Temporal.Now.instant());
    // 外形監視がいつも今の状態を読めるよう、ほかの読み取りと違って CDN に持たせない
    return c.json(health, health.status === 'ok' ? 200 : 503, {
      'Cache-Control': 'no-store',
    });
  });
