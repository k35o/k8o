import { field } from '@k8ordo/field';
import { definePageState } from '@k8ordo/state';

// 表示する枚は fragment の #<番号>（1 始まり）。番号でない fragment と #0 も受けられるよう文字列のまま持ち、
// slideIndexOf が読むときに解く
export const slideDeckState = definePageState('slide-deck', {
  url: {
    mode: field.enum(['viewer', 'presenter'], { default: 'viewer' }),
    session: field.string(),
  },
  hash: field.string(),
});

const SLIDE_HASH = /^\d+$/u;

export const isSlideHash = (hash: string): boolean => SLIDE_HASH.test(hash);

// 番号でない fragment と 0 は 1 枚目
export const slideIndexOf = (hash: string): number =>
  isSlideHash(hash) ? Math.max(0, Number(hash) - 1) : 0;

export const slideHashOf = (index: number): string => (index + 1).toString();
