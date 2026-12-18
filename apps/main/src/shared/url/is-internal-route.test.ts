import { expect, it } from 'vitest';

import { isInternalRoute } from './is-internal-route';

it('httpから始まるhrefはexternalなものとして判定する', () => {
  expect(isInternalRoute('https://k8o.me/dummy')).toBe(false);
});

it('httpから始まらないhrefはexternalなものとして判定する', () => {
  expect(isInternalRoute('/dummy')).toBe(true);
});
