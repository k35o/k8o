import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { describe, expect, it, onTestFinished } from 'vitest';

import { allowSelfScripts } from './dev-page-policy.ts';

const policyOf = async (policy: string): Promise<string | null> => {
  const server = createServer((_request, response) => {
    allowSelfScripts(response);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response
      .writeHead(200, 'OK', ['Content-Security-Policy', policy])
      .end('ok');
  });
  onTestFinished(() => {
    server.close();
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address() as AddressInfo;
  const response = await fetch(`http://127.0.0.1:${port}/`);
  return response.headers.get('Content-Security-Policy');
};

describe('allowSelfScripts', () => {
  describe('正常系', () => {
    it("ページの CSP の 'strict-dynamic' を、ビルドと同じ 'self' に替える", async () => {
      await expect(
        policyOf("script-src 'nonce-a' 'strict-dynamic' 'unsafe-eval'"),
      ).resolves.toBe("script-src 'nonce-a' 'self' 'unsafe-eval'");
    });
  });

  describe('エッジケース', () => {
    it("'strict-dynamic' の無い CSP は変えない", async () => {
      await expect(policyOf("script-src 'self'")).resolves.toBe(
        "script-src 'self'",
      );
    });
  });
});
