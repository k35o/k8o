import { field } from '@k8ordo/field';
import { Hono } from 'hono';

import { requiredText } from '../../../shared/http/required-text.ts';
import { validate } from '../../../shared/http/validate.ts';
import { submitInquiry } from '../application/submit-inquiry.ts';

const inquiryField = field.object({ message: requiredText(255) });

export const inquiryPublicRoutes = new Hono().post(
  '/',
  validate('json', inquiryField),
  async (c) => {
    await submitInquiry(c.req.valid('json').message);
    return c.body(null, 204);
  },
);
