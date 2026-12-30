import app from '../../index.ts';

export const ORIGIN = 'https://k8o.me';

// 1 日に 1 回ほどしか変わらない公開データの Cache-Control
export const DAILY_CACHE_CONTROL =
  'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400';

export const post = (
  path: string,
  headers: Record<string, string> = {},
): Promise<Response> =>
  Promise.resolve(app.request(path, { method: 'POST', headers }));

export const sendJson = (path: string, body: unknown): Promise<Response> =>
  Promise.resolve(
    app.request(path, {
      method: 'POST',
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );
