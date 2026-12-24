import { field } from '@k8ordo/field';
import { toStandardSchema } from '@k8ordo/field/standard';
import { Hono } from 'hono';
import { validator } from 'hono/validator';

import { publicCacheControl } from '../../../shared/cache/public-cache-control.ts';
import { requiredText } from '../../../shared/http/required-text.ts';
import { validate } from '../../../shared/http/validate.ts';
import { getPublicPushLogs } from '../application/public-push-logs.ts';
import {
  rejectSubscription,
  subscribe,
  unsubscribe,
} from '../application/subscriptions.ts';

const endpointInput = requiredText(2048);
const keyInput = requiredText(256);

const subscribeSchema = toStandardSchema(
  field.object({
    endpoint: endpointInput,
    keys: field.object({ p256dh: keyInput, auth: keyInput }),
  }),
);

const unsubscribeSchema = toStandardSchema(
  field.object({ endpoint: endpointInput, auth: keyInput }),
);

export const pushSubscriptionPublicRoutes = new Hono()
  .post(
    '/',
    validator('json', async (value, c) => {
      const parsed = subscribeSchema['~standard'].validate(value);
      if (parsed.issues !== undefined) {
        return c.json({ ok: false, error: 'invalid_request' } as const, 400);
      }
      const rejection = await rejectSubscription(parsed.value);
      if (rejection !== null) {
        return c.json({ ok: false, error: rejection } as const, 400);
      }
      return parsed.value;
    }),
    async (c) => {
      await subscribe(c.req.valid('json'));
      return c.body(null, 204);
    },
  )
  .delete('/', validate('json', unsubscribeSchema), async (c) => {
    const { endpoint, auth } = c.req.valid('json');
    await unsubscribe(endpoint, auth);
    return c.body(null, 204);
  });

export const pushLogPublicRoutes = new Hono().get('/', async (c) =>
  c.json(await getPublicPushLogs(), 200, {
    'Cache-Control': publicCacheControl({ maxAge: 60, sMaxAge: 600 }),
  }),
);
