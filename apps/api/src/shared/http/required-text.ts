import { field } from '@k8ordo/field';
import type { Field, TextData } from '@k8ordo/field';

/**
 * 1 字以上 maxLength 字以下の、省略できない文字列。field の maxLength は絵文字を 2 字と数えるので、
 * 1 字と数えるように正規表現で字数を限る
 */
export const requiredText = (maxLength: number): Field<string, TextData> =>
  field.string({ required: true, pattern: `[\\s\\S]{1,${maxLength}}` });
