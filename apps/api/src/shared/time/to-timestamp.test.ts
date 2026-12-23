import { describe, expect, it } from 'vitest';

import { toTimestamp } from './to-timestamp.ts';

describe('toTimestamp', () => {
  it('秒未満が 0 でも、ミリ秒までの桁を揃える', () => {
    expect(toTimestamp(Temporal.Instant.from('2026-01-01T00:00:00Z'))).toBe(
      '2026-01-01T00:00:00.000Z',
    );
  });

  it('ミリ秒より細かい桁は切り捨てる', () => {
    expect(
      toTimestamp(Temporal.Instant.from('2026-01-01T00:00:00.123999999Z')),
    ).toBe('2026-01-01T00:00:00.123Z');
  });
});
