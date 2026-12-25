import { field } from '@k8ordo/field';
import { toStandardSchema } from '@k8ordo/field/standard';
import { Hono } from 'hono';

import { validate } from '../../../shared/http/validate.ts';
import { submitReports } from '../application/submit-reports.ts';

// ブラウザの Reporting API が application/reports+json で送る形。main のクライアントの
// エラーも同じ形で送る
const reportField = field.object({
  type: field.string(),
  age: field.number({ required: true }),
  url: field.string(),
  user_agent: field.string(),
  body: field.record(field.unknown()),
});

const reportsSchema = toStandardSchema(field.list(reportField));

export const reportPublicRoutes = new Hono().post(
  '/',
  validate('json', reportsSchema),
  async (c) => {
    await submitReports(c.req.valid('json'));
    return c.body(null, 204);
  },
);
