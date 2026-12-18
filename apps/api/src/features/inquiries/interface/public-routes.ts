import { Hono } from 'hono';
import * as z from 'zod/mini';

import { validate } from '../../../shared/http/validate.ts';
import { submitInquiry } from '../application/submit-inquiry.ts';

const inquirySchema = z.object({
  message: z.string().check(z.minLength(1), z.maxLength(255)),
});

export const inquiryPublicRoutes = new Hono().post(
  '/',
  validate('json', inquirySchema),
  async (c) => {
    await submitInquiry(c.req.valid('json').message);
    return c.body(null, 204);
  },
);
