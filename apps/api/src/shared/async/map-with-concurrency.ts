export const mapWithConcurrency = async <T, R>(
  items: readonly T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> => {
  const results = Array.from<R>({ length: items.length });
  const iterator = items.entries();

  const worker = async (): Promise<void> => {
    for (const [index, item] of iterator) {
      results[index] = await fn(item, index);
    }
  };

  const workerCount = Math.max(1, Math.min(concurrency, items.length));
  const workers: Array<Promise<void>> = [];
  for (let i = 0; i < workerCount; i += 1) {
    workers.push(worker());
  }
  await Promise.all(workers);

  return results;
};
