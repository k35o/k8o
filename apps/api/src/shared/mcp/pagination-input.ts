import { field } from '@k8ordo/field';
import type { Field, NumberData } from '@k8ordo/field';

export const pageInput = field.integer({ min: 1, default: 1 });

export const pageSizeInput = (
  max: number,
  defaultSize: number,
): Field<number, NumberData> =>
  field.integer({ min: 1, max, default: defaultSize });
