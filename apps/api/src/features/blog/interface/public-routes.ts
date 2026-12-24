import { field } from '@k8ordo/field';
import { toStandardSchema } from '@k8ordo/field/standard';
import { Hono } from 'hono';
import { validator } from 'hono/validator';

import { validate } from '../../../shared/http/validate.ts';
import { BLOG_SLUG_PATTERN } from '../application/blog-slug.ts';
import { countBlogView } from '../application/count-view.ts';
import { submitBlogFeedback } from '../application/submit-feedback.ts';

const slugParamSchema = toStandardSchema(
  field.object({
    slug: field.string({
      required: true,
      maxLength: 200,
      pattern: BLOG_SLUG_PATTERN,
    }),
  }),
);

const feedbackSchema = toStandardSchema(
  field.object({
    // 画面が送るのは「良い（1）」と「悪い（2）」だけ
    feedbackId: field.nullable(field.enum([1, 2])),
    // requiredText と同じく、絵文字を 1 字と数えるように正規表現で 500 字に限る
    comment: field.present(
      field.string({ pattern: String.raw`[\s\S]{0,500}` }),
    ),
  }),
);

const validateSlug = validate('param', slugParamSchema);

export const blogPublicRoutes = new Hono()
  .post('/:slug/views', validateSlug, async (c) => {
    const result = await countBlogView(c.req.valid('param').slug);
    if (result === 'not_found') {
      return c.json({ ok: false, error: 'not_found' } as const, 404);
    }
    return c.body(null, 204);
  })
  .post(
    '/:slug/feedback',
    validateSlug,
    validator('json', (value, c) => {
      const parsed = feedbackSchema['~standard'].validate(value);
      // 評価もコメントも無いフィードバックは受け付けない
      return parsed.issues === undefined &&
        (parsed.value.feedbackId !== null || parsed.value.comment !== '')
        ? parsed.value
        : c.json({ ok: false, error: 'invalid_request' } as const, 400);
    }),
    async (c) => {
      const result = await submitBlogFeedback(
        c.req.valid('param').slug,
        c.req.valid('json'),
      );
      if (result === 'not_found') {
        return c.json({ ok: false, error: 'not_found' } as const, 404);
      }
      return c.body(null, 204);
    },
  );
