import { field } from '@k8ordo/field';
import type { Field, NumberData } from '@k8ordo/field';

export const pageInput = field.integer({
  min: 1,
  // 上限を書かないと 1e300 のような、正確に数えられない整数まで受け取る
  max: Number.MAX_SAFE_INTEGER,
  default: 1,
});

export const pageSizeInput = (
  max: number,
  defaultSize: number,
): Field<number, NumberData> =>
  field.integer({ min: 1, max, default: defaultSize });
