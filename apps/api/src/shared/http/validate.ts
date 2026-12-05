import type { TypedResponse, ValidationTargets } from 'hono';
import { validator } from 'hono/validator';
import type * as z from 'zod/mini';

type InvalidRequest = TypedResponse<
  { readonly ok: false; readonly error: 'invalid_request' },
  400,
  'json'
>;

type Validation<
  Target extends keyof ValidationTargets,
  Schema extends z.ZodMiniType,
> = ReturnType<
  typeof validator<
    unknown,
    string,
    string,
    Target,
    string,
    (value: ValidationTargets[Target]) => z.output<Schema> | InvalidRequest
  >
>;

// 形の誤りは、どこが違うかを返さずに 400 の invalid_request にする
export const validate = <
  Target extends keyof ValidationTargets,
  Schema extends z.ZodMiniType,
>(
  target: Target,
  schema: Schema,
): Validation<Target, Schema> =>
  validator(target, (value, c) => {
    const parsed = schema.safeParse(value);
    return parsed.success
      ? parsed.data
      : c.json({ ok: false, error: 'invalid_request' } as const, 400);
  });
