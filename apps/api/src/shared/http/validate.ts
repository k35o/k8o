import type { TypedResponse, ValidationTargets } from 'hono';
import { validator } from 'hono/validator';

type InvalidRequest = TypedResponse<
  { readonly ok: false; readonly error: 'invalid_request' },
  400,
  'json'
>;

type Validated<Value> =
  | { readonly value: Value; readonly issues?: undefined }
  | { readonly issues: readonly unknown[] };

// @k8ordo/field の宣言と reports の zod のスキーマを同じ口で受け取るため、Standard Schema の検証だけを求める
type Schema<Value> = {
  readonly '~standard': {
    readonly validate: (
      value: unknown,
    ) => Validated<Value> | Promise<Validated<Value>>;
  };
};

type Validation<Target extends keyof ValidationTargets, Value> = ReturnType<
  typeof validator<
    unknown,
    string,
    string,
    Target,
    string,
    (value: ValidationTargets[Target]) => Promise<Value | InvalidRequest>
  >
>;

// 形の誤りは、どこが違うかを返さずに 400 の invalid_request にする
export const validate = <Target extends keyof ValidationTargets, Value>(
  target: Target,
  schema: Schema<Value>,
): Validation<Target, Value> =>
  validator(target, async (value, c) => {
    const parsed = await schema['~standard'].validate(value);
    return parsed.issues === undefined
      ? parsed.value
      : c.json({ ok: false, error: 'invalid_request' } as const, 400);
  });
