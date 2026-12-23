// Instant は暦を持たず、日の単位では引けない
export const daysBefore = (
  now: Temporal.Instant,
  days: number,
): Temporal.Instant => now.subtract({ hours: days * 24 });
