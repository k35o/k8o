import type { Field } from '@k8ordo/field';
import { parse } from '@k8ordo/field/standard';
import type { OutputOf } from '@k8ordo/field/standard';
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
export const validate = <
  Target extends keyof ValidationTargets,
  F extends Field,
>(
  target: Target,
  field: F,
): Validation<Target, OutputOf<F>> =>
  validator(target, (value, c) => {
    const parsed = parse(field, value);
    return parsed.success
      ? parsed.value
      : c.json({ ok: false, error: 'invalid_request' } as const, 400);
  });
