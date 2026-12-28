import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import onError from '../on-error.client';

const fetchMock = vi.fn<typeof fetch>();

const sentReports = (): unknown => {
  const body = fetchMock.mock.calls[0]?.[1]?.body;
  return typeof body === 'string' ? JSON.parse(body) : undefined;
};

beforeEach(() => {
  fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('window', {
    location: { href: 'https://k8o.me/' },
    navigator: { userAgent: 'Mozilla/5.0' },
  });
  vi.stubEnv('DEV', false);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('onError', () => {
  it.each([
    ['画面に失敗が出たエラー', false],
    ['React が描き直して済ませたエラー', true],
  ])('%sを、描き直したかを付けて送る', async (_, recovered) => {
    onError(new Error('描画に失敗しました'), {
      componentStack: undefined,
      recovered,
    });

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledOnce();
    });
    expect(sentReports()).toMatchObject([
      {
        type: 'client-error',
        body: { message: '描画に失敗しました', recovered },
      },
    ]);
  });

  it('開発中のエラーは送らない', () => {
    vi.stubEnv('DEV', true);

    onError(new Error('描画に失敗しました'), {
      componentStack: undefined,
      recovered: false,
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
