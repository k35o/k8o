import type { StandardSchema } from '@k8ordo/field/standard';
import type { TypedResponse, ValidationTargets } from 'hono';
import { validator } from 'hono/validator';

type InvalidRequest = TypedResponse<
  { readonly ok: false; readonly error: 'invalid_request' },
  400,
  'json'
>;

type Validation<Target extends keyof ValidationTargets, Value> = ReturnType<
  typeof validator<
    unknown,
    string,
    string,
    Target,
    string,
    (value: ValidationTargets[Target]) => Value | InvalidRequest
  >
>;

// 形の誤りは、どこが違うかを返さずに 400 の invalid_request にする
export const validate = <Target extends keyof ValidationTargets, Value>(
  target: Target,
  schema: StandardSchema<unknown, Value>,
): Validation<Target, Value> =>
  validator(target, (value, c) => {
    const parsed = schema['~standard'].validate(value);
    return parsed.issues === undefined
      ? parsed.value
      : c.json({ ok: false, error: 'invalid_request' } as const, 400);
  });
