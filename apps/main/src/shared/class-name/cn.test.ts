import { describe, expect, it } from 'vitest';

import { cn } from './cn';

describe('cn', () => {
  it('truthyなclass名だけを空白区切りで結合する', () => {
    expect(cn('root', false, undefined, null, 'active')).toBe('root active');
  });
});
