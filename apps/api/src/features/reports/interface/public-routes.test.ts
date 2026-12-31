import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import app from '../../../index.ts';
import { ORIGIN, sendJson } from '../../../shared/http/testing.ts';
import {
  countReportsSince,
  insertReports,
} from '../infrastructure/report-repository.ts';

// app はほかの機能の repository も読み込み、DB のクライアントを作ってしまうので、空の db に差し替える
vi.mock('@repo/database', () => ({ db: {} }));
vi.mock('../infrastructure/report-repository.ts', () => ({
  countReportsSince: vi.fn(),
  insertReports: vi.fn(),
  findReports: vi.fn(),
  findReportTypeCounts: vi.fn(),
}));

const PATH = '/public/reports';

// ブラウザの Reporting API が送る形（Origin は Chromium 134 より前だと付かない）
const sendReports = (
  body: unknown,
  headers: Record<string, string> = {},
): Promise<Response> =>
  Promise.resolve(
    app.request(PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/reports+json', ...headers },
      body: JSON.stringify(body),
    }),
  );

const CSP_REPORT = {
  age: 12,
  type: 'csp-violation',
  url: 'https://k8o.me/blog/media-pseudos',
  user_agent: 'Mozilla/5.0',
  body: {
    documentURL: 'https://k8o.me/blog/media-pseudos',
    effectiveDirective: 'connect-src',
    blockedURL: 'https://evil.example/collect',
  },
};

describe('POST /public/reports', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(countReportsSince).mockResolvedValue(0);
    vi.mocked(insertReports).mockResolvedValue();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('正常系', () => {
    it('Chromium と同じ形のプリフライトに、Origin と Content-Type を許可して答える', async () => {
      const res = await app.request(PATH, {
        method: 'OPTIONS',
        headers: {
          Origin: ORIGIN,
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'content-type',
        },
      });

      expect(res.status).toBe(204);
      expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
      expect(res.headers.get('access-control-allow-headers')).toMatch(
        /content-type/iu,
      );
    });

    it('application/reports+json のレポートを、種別・URL・本文だけ保存して 204 を返す', async () => {
      const res = await sendReports([CSP_REPORT], { Origin: ORIGIN });

      expect(res.status).toBe(204);
      expect(insertReports).toHaveBeenCalledWith([
        {
          type: 'csp-violation',
          url: 'https://k8o.me/blog/media-pseudos',
          body: CSP_REPORT.body,
        },
      ]);
    });

    it('Origin の無いレポートも受ける', async () => {
      const res = await sendReports([CSP_REPORT]);

      expect(res.status).toBe(204);
      expect(insertReports).toHaveBeenCalledOnce();
    });

    it('main のクライアントのエラーを application/json で受ける', async () => {
      const res = await sendJson(PATH, [
        {
          type: 'client-error',
          age: 0,
          url: 'https://k8o.me/',
          user_agent: 'Mozilla/5.0',
          body: { name: 'TypeError', message: 'x is undefined' },
        },
      ]);

      expect(res.status).toBe(204);
      expect(insertReports).toHaveBeenCalledWith([
        {
          type: 'client-error',
          url: 'https://k8o.me/',
          body: { name: 'TypeError', message: 'x is undefined' },
        },
      ]);
    });
  });

  describe('異常系', () => {
    it('許可していない Origin のプリフライトには、Origin を許可しない', async () => {
      const res = await app.request(PATH, {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://evil.example',
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'content-type',
        },
      });

      expect(res.headers.get('access-control-allow-origin')).toBeNull();
    });

    it.each([
      ['type の無い', { type: undefined }],
      ['age の無い', { age: undefined }],
      ['url の無い', { url: undefined }],
      ['url が null の', { url: null }],
      ['user_agent の無い', { user_agent: undefined }],
      ['body の無い', { body: undefined }],
      ['body が null の', { body: null }],
      ['body が配列の', { body: [] }],
    ])('%sレポートは 400 にして保存しない', async (_, broken) => {
      const res = await sendReports([{ ...CSP_REPORT, ...broken }]);

      expect(res.status).toBe(400);
      expect(insertReports).not.toHaveBeenCalled();
    });

    it('1 件でも形が違えば、ほかのレポートも保存しない', async () => {
      const res = await sendReports([CSP_REPORT, null]);

      expect(res.status).toBe(400);
      expect(insertReports).not.toHaveBeenCalled();
    });

    // Safari は CSP 違反を application/csp-report で送る。JSON 系の Content-Type でないので本文を読まない
    it('application/csp-report は本文を読まずに 400 にして保存しない', async () => {
      const res = await app.request(PATH, {
        method: 'POST',
        headers: {
          Origin: ORIGIN,
          'Content-Type': 'application/csp-report',
        },
        body: JSON.stringify({
          type: 'csp-violation',
          url: CSP_REPORT.url,
          body: CSP_REPORT.body,
        }),
      });

      expect(res.status).toBe(400);
      expect(insertReports).not.toHaveBeenCalled();
    });

    it('64KB を超える本文は 413 にして保存しない', async () => {
      const res = await sendReports([
        { ...CSP_REPORT, body: { sample: 'a'.repeat(64 * 1024) } },
      ]);

      expect(res.status).toBe(413);
      expect(insertReports).not.toHaveBeenCalled();
    });

    it.each([
      ['type が 65 字の', { type: 'a'.repeat(65) }],
      ['url が 2049 字の', { url: `https://k8o.me/${'a'.repeat(2034)}` }],
      [
        'body が JSON で 8193 字の',
        { body: { sample: 'a'.repeat(8193 - '{"sample":""}'.length) } },
      ],
    ])(
      '%sレポートは捨て、ほかのレポートだけを保存して 204 を返す',
      async (_, override) => {
        const res = await sendReports([
          { ...CSP_REPORT, ...override },
          CSP_REPORT,
        ]);

        expect(res.status).toBe(204);
        expect(insertReports).toHaveBeenCalledWith([
          {
            type: CSP_REPORT.type,
            url: CSP_REPORT.url,
            body: CSP_REPORT.body,
          },
        ]);
      },
    );

    it('51 件を送ったら、先頭の 50 件だけを保存して 204 を返す', async () => {
      const reports = Array.from({ length: 51 }, (_, i) => ({
        ...CSP_REPORT,
        url: `https://k8o.me/${i}`,
      }));

      const res = await sendReports(reports);

      expect(res.status).toBe(204);
      expect(insertReports).toHaveBeenCalledWith(
        reports.slice(0, 50).map(({ type, url, body }) => ({
          type,
          url,
          body,
        })),
      );
    });

    it('すべてが上限を超えていても 204 を返し、何も保存しない', async () => {
      const res = await sendReports([{ ...CSP_REPORT, type: 'a'.repeat(65) }]);

      expect(res.status).toBe(204);
      expect(insertReports).not.toHaveBeenCalled();
    });

    it('1 日の上限まで保存していたら、送り直されないように 204 を返して捨てる', async () => {
      vi.mocked(countReportsSince).mockResolvedValue(1000);

      const res = await sendReports([CSP_REPORT]);

      expect(res.status).toBe(204);
      expect(insertReports).not.toHaveBeenCalled();
    });

    it.each([
      ['レポートそのもの', CSP_REPORT],
      ['null', null],
    ])('本文が配列でなく%sなら 400 にして保存しない', async (_, body) => {
      const res = await sendReports(body);

      expect(res.status).toBe(400);
      expect(insertReports).not.toHaveBeenCalled();
    });

    // 410 はブラウザに送り先を消させるので返さない。保存の失敗は送り直してもらう
    it('保存に失敗したら 500 を返す', async () => {
      vi.mocked(insertReports).mockRejectedValue(new Error('db down'));

      const res = await sendReports([CSP_REPORT]);

      expect(res.status).toBe(500);
    });
  });

  describe('エッジケース', () => {
    it('空の配列は 204 を返す', async () => {
      const res = await sendReports([]);

      expect(res.status).toBe(204);
    });

    it('空の項目と、body の中の null はそのまま保存する', async () => {
      const report = {
        ...CSP_REPORT,
        type: '',
        url: '',
        user_agent: '',
        body: { sample: null },
      };

      const res = await sendReports([report, { ...report, body: {} }]);

      expect(res.status).toBe(204);
      expect(insertReports).toHaveBeenCalledWith([
        { type: '', url: '', body: { sample: null } },
        { type: '', url: '', body: {} },
      ]);
    });

    it('どの項目も上限ちょうどのレポートは保存する', async () => {
      const report = {
        ...CSP_REPORT,
        type: 'a'.repeat(64),
        url: `https://k8o.me/${'a'.repeat(2033)}`,
        body: { sample: 'a'.repeat(8192 - '{"sample":""}'.length) },
      };

      const res = await sendReports([report]);

      expect(res.status).toBe(204);
      expect(insertReports).toHaveBeenCalledWith([
        { type: report.type, url: report.url, body: report.body },
      ]);
    });
  });
});
