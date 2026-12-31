import { vi } from 'vitest';

type UpstreamFeature = {
  kind: string;
  name?: string;
  status?: {
    baseline: 'high' | 'low' | false;
    support: Record<string, string>;
  };
};

type WebFeatures = { features: Record<string, UpstreamFeature> };

export const upstreamFeature = (
  name: string,
  baseline: 'high' | 'low' | false,
  chrome = '57',
): UpstreamFeature => ({
  kind: 'feature',
  name,
  status: { baseline, support: { chrome } },
});

// 取り込みの検証は 800 件以上の機能と、flexbox と grid を求める
const COMMON_FEATURES: Record<string, UpstreamFeature> = {
  flexbox: upstreamFeature('Flexbox', 'high'),
  grid: upstreamFeature('Grid', 'high'),
  ...Object.fromEntries(
    Array.from({ length: 800 }, (_, i): [string, UpstreamFeature] => [
      `common-${i}`,
      upstreamFeature(`Common ${i}`, 'high'),
    ]),
  ),
};

/** 検証を通る大きさの web-features の data.json に、`features` を足したもの */
export const webFeaturesWith = (
  features: Record<string, UpstreamFeature> = {},
): WebFeatures => ({ features: { ...COMMON_FEATURES, ...features } });

/** `version` の web-features が配られているものとして、`fetch` に答えさせる。`data` が null なら、どの配布元も 503 を返す */
export const stubWebFeatures = (
  version: string,
  data: WebFeatures | null,
): void => {
  vi.stubGlobal('fetch', (_url: string, init?: RequestInit) =>
    Promise.resolve(
      init?.method === 'HEAD'
        ? new Response(null, {
            status: 302,
            headers: {
              location: `https://github.com/web-platform-dx/web-features/releases/download/v${version}/data.json`,
            },
          })
        : data === null
          ? new Response(null, { status: 503 })
          : Response.json({ browsers: {}, ...data }),
    ),
  );
};
