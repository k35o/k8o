import { field } from '@k8ordo/field';
import { Hono } from 'hono';

import { validate } from '../../../shared/http/validate.ts';
import { submitReports } from '../application/submit-reports.ts';

// ブラウザの Reporting API が application/reports+json で送る形。main のクライアントの
// エラーも同じ形で送る
const reportField = field.object({
  type: field.string(),
  age: field.number(),
  url: field.string(),
  user_agent: field.string(),
  body: field.record(field.unknown()),
});

export const reportPublicRoutes = new Hono().post(
  '/',
  validate('json', field.list(reportField)),
  async (c) => {
    await submitReports(c.req.valid('json'));
    return c.body(null, 204);
  },
);
