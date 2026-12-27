import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { describe, expect, it } from 'vitest';

import { pagePolicy, securityHeaders } from './security-headers';

const directivesOf = (policy: string | undefined): string[] =>
  (policy ?? '')
    .split(';')
    .map((directive) => directive.trim())
    .filter((directive) => directive !== '');

const directive = (
  policy: string | undefined,
  name: string,
): string | undefined =>
  directivesOf(policy).find(
    (entry) => entry === name || entry.startsWith(`${name} `),
  );

const production = securityHeaders('production');
const preview = securityHeaders('preview');
const development = securityHeaders('development');
const csp = production['Content-Security-Policy'];
const previewCsp = preview['Content-Security-Policy'];
const devCsp = development['Content-Security-Policy'];

describe('securityHeaders', () => {
  describe('正常系', () => {
    it('本番は、自分のオリジンのほかに GA のスクリプトだけを読む', () => {
      expect(directive(csp, 'script-src')).toBe(
        "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com",
      );
    });

    it('埋め込むのは、読者が書き換えた js を動かす、別サイトの実行ページだけ', () => {
      expect(directive(csp, 'frame-src')).toBe(
        'frame-src https://k8o-demo.vercel.app',
      );
    });

    it('自分のオリジンのほかに GA のタグと計測と api にだけ接続する', () => {
      expect(directive(csp, 'connect-src')).toBe(
        "connect-src 'self' https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://api.k8o.me",
      );
    });

    it('違反を api の送り先に届ける', () => {
      expect(directive(csp, 'report-to')).toBe('report-to csp-endpoint');
      expect(production['Reporting-Endpoints']).toBe(
        'csp-endpoint="https://api.k8o.me/public/reports"',
      );
    });

    it('Trusted Types は Report-Only でだけ縛り、生の文字列を渡す sink と、例の文書と Service Worker の登録の policy のほかのポリシーを作るものを報告する', () => {
      expect(directive(csp, 'require-trusted-types-for')).toBeUndefined();
      expect(directive(csp, 'trusted-types')).toBeUndefined();
      expect(
        directivesOf(production['Content-Security-Policy-Report-Only']),
      ).toStrictEqual([
        "require-trusted-types-for 'script'",
        'trusted-types k8o-demo k8ordo-service-worker',
        'report-to csp-endpoint',
      ]);
    });

    it('ほかのオリジンの窓とは、開いた側と開かれた側の参照を切る', () => {
      expect(production['Cross-Origin-Opener-Policy']).toBe('same-origin');
    });

    it('http の読み込みを https に上げる', () => {
      expect(directive(csp, 'upgrade-insecure-requests')).toBe(
        'upgrade-insecure-requests',
      );
    });

    it('preview は、Vercel が差し込む Toolbar のスクリプトと iframe も許す', () => {
      expect(directive(previewCsp, 'script-src')).toBe(
        "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://vercel.live",
      );
      expect(directive(previewCsp, 'frame-src')).toBe(
        'frame-src https://k8o-demo.vercel.app https://vercel.live',
      );
    });

    it('dev は、React の開発版が使う eval も許す', () => {
      expect(directive(devCsp, 'script-src')).toBe(
        "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com 'unsafe-eval'",
      );
    });

    it('dev が埋め込む実行ページは、dev のサーバーが配るものだけ', () => {
      expect(directive(devCsp, 'frame-src')).toBe("frame-src 'self'");
    });

    it('dev は、手元の api にも接続する', () => {
      expect(directive(devCsp, 'connect-src')).toBe(
        "connect-src 'self' https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://api.k8o.me https://api.k8o.localhost:* https://*.api.k8o.localhost:*",
      );
    });
  });

  describe('エッジケース', () => {
    it('記事は例の URL を iframe に埋め込まずに fetch で読むので、ページの connect-src が自分のオリジンを許す', () => {
      expect(directive(csp, 'connect-src')).toContain("'self'");
    });

    it('dev は、Safari が localhost の http まで https に上げないよう、upgrade-insecure-requests を付けない', () => {
      expect(directive(devCsp, 'upgrade-insecure-requests')).toBeUndefined();
    });
  });
});

describe('pagePolicy', () => {
  describe('正常系', () => {
    it('外は GA のスクリプトだけを読む', () => {
      expect(pagePolicy('production', [])).toStrictEqual({
        'script-src': ['https://www.googletagmanager.com'],
      });
    });

    it('記事の動く例の文書の inline の script は、ハッシュで許す', () => {
      expect(
        pagePolicy('production', ["'sha256-bridge'", "'sha256-demo'"]),
      ).toStrictEqual({
        'script-src': [
          "'sha256-bridge'",
          "'sha256-demo'",
          'https://www.googletagmanager.com',
        ],
      });
    });

    it('preview は、Vercel が差し込む Toolbar のスクリプトも許す', () => {
      expect(pagePolicy('preview', [])).toStrictEqual({
        'script-src': [
          'https://www.googletagmanager.com',
          'https://vercel.live',
        ],
      });
    });
  });

  describe('エッジケース', () => {
    it('頭の CSP は、ページごとのハッシュを持てないので inline の script を許したままにする', () => {
      expect(directive(csp, 'script-src')).toContain("'unsafe-inline'");
    });
  });
});

const repoRoot = join(cwd(), '../..');

// パッケージの中で作った policy の値も、アプリのどの sink にも通る。アプリと、packages/ の全部を見る
const sourceFiles = [
  join(repoRoot, 'apps/main/src'),
  ...readdirSync(join(repoRoot, 'packages')).map((name) =>
    join(repoRoot, 'packages', name, 'src'),
  ),
]
  .filter((dir) => existsSync(dir))
  .flatMap((dir) =>
    readdirSync(dir, { recursive: true, encoding: 'utf8' })
      .filter((file) =>
        /^(?!content\/)(?!.*\.(?:test|d)\.tsx?$).*\.tsx?$/u.test(file),
      )
      .map((file) => join(dir, file)),
  );

const createdPolicyNames = sourceFiles.flatMap((file) =>
  Array.from(
    readFileSync(file, 'utf8').matchAll(/createPolicy\(\s*([^,)\s]+)/gu),
    (match) => match[1],
  ),
);

describe('Trusted Types の policy', () => {
  describe('正常系', () => {
    // default の policy は sink に渡した文字列をそこで変換し、違反として上がらなくなる
    it('k8o が作る policy は例の文書のものだけにし、default は作らない', () => {
      expect(createdPolicyNames).toStrictEqual(['DEMO_TRUSTED_TYPES_POLICY']);
    });
  });
});
