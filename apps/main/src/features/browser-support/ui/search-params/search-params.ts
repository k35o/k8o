import { field } from '@k8ordo/field';
import { definePageState } from '@k8ordo/state';

// 絞り込みの真偽値は文字列のまま持ち、readFlag で読む。field.boolean は ?widely=abc を既定の真に読み、
// 外に貼られたリンクでチェックの向きが変わる
export const browserSupportListState = definePageState('browser-support', {
  url: {
    q: field.string(),
    widely: field.string({ default: 'true' }),
    newly: field.string({ default: 'true' }),
    limited: field.string({ default: 'false' }),
    recent: field.string({ default: 'false' }),
    year: field.string(),
  },
});

export const readFlag = (value: string): boolean => value === 'true';

export const readYear = (
  year: string,
  availableYears: readonly string[],
  defaultYear: string,
): string => (availableYears.includes(year) ? year : defaultYear);
