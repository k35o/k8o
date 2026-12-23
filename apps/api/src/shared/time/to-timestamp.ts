// DB の時刻は Date の toISOString の形で入っていて、文字列のまま大小を比べる。
// Instant の toString は 0 の秒未満を省き、比べた結果が狂うので、桁を揃える
export const toTimestamp = (at: Temporal.Instant): string =>
  at.toString({ fractionalSecondDigits: 3 });
