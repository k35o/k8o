import { db } from '@repo/database';
import { describe, expect, it } from 'vitest';

import app from '../../../index.ts';
import { ORIGIN, sendJson } from '../../../shared/http/testing.ts';

const storedMessages = async (): Promise<Array<string | null>> =>
  (await db.query.comments.findMany()).map(({ message }) => message);

describe('POST /public/inquiries', () => {
  describe('正常系', () => {
    it('お問い合わせを保存して 204 を返す', async () => {
      const res = await sendJson('/public/inquiries', {
        message: '質問です',
      });

      expect(res.status).toBe(204);
      expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
      await expect(storedMessages()).resolves.toStrictEqual(['質問です']);
    });

    it('JSON のプリフライトに Content-Type を許可して答える', async () => {
      const res = await app.request('/public/inquiries', {
        method: 'OPTIONS',
        headers: {
          Origin: ORIGIN,
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'content-type',
        },
      });

      expect(res.status).toBe(204);
      expect(res.headers.get('access-control-allow-headers')).toMatch(
        /content-type/iu,
      );
    });
  });

  describe('異常系', () => {
    it.each([
      ['message が空', { message: '' }],
      ['message が 256字', { message: 'あ'.repeat(256) }],
      ['message が絵文字 256 個', { message: '👍'.repeat(256) }],
      ['message が無い', {}],
      ['message が null', { message: null }],
      ['message が数', { message: 1 }],
      ['本文が null', null],
      ['本文が配列', ['質問です']],
    ])('形の違うお問い合わせは 400 にして保存しない（%s）', async (_, body) => {
      const res = await sendJson('/public/inquiries', body);

      expect(res.status).toBe(400);
      await expect(res.json()).resolves.toStrictEqual({
        ok: false,
        error: 'invalid_request',
      });
      await expect(storedMessages()).resolves.toStrictEqual([]);
    });

    it('Content-Type が JSON でなければ、本文が正しい JSON でも 400 にして保存しない', async () => {
      const res = await app.request('/public/inquiries', {
        method: 'POST',
        headers: { Origin: ORIGIN, 'Content-Type': 'text/plain' },
        body: JSON.stringify({ message: 'hi' }),
      });

      expect(res.status).toBe(400);
      await expect(storedMessages()).resolves.toStrictEqual([]);
    });

    it('壊れた JSON は 400 の invalid_request にして保存しない', async () => {
      const res = await app.request('/public/inquiries', {
        method: 'POST',
        headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
        body: '{"message":',
      });

      expect(res.status).toBe(400);
      await expect(res.json()).resolves.toStrictEqual({
        ok: false,
        error: 'invalid_request',
      });
      await expect(storedMessages()).resolves.toStrictEqual([]);
    });

    it('許可していない Origin からのフォームと同じ形の POST は 403 にする', async () => {
      const res = await app.request('/public/inquiries', {
        method: 'POST',
        headers: {
          Origin: 'https://evil.example',
          'Content-Type': 'text/plain',
        },
        body: JSON.stringify({ message: 'hi' }),
      });

      expect(res.status).toBe(403);
      await expect(storedMessages()).resolves.toStrictEqual([]);
    });
  });

  describe('エッジケース', () => {
    // 絵文字は JavaScript の length では 2 字になる
    it.each(['あ', '👍'])(
      '255字ちょうどは受け付ける（%s を並べたもの）',
      async (character) => {
        const message = character.repeat(255);

        const res = await sendJson('/public/inquiries', { message });

        expect(res.status).toBe(204);
        await expect(storedMessages()).resolves.toStrictEqual([message]);
      },
    );

    it('空白だけや改行を含むお問い合わせも、削らずに保存する', async () => {
      const res = await sendJson('/public/inquiries', { message: ' \n' });

      expect(res.status).toBe(204);
      await expect(storedMessages()).resolves.toStrictEqual([' \n']);
    });
  });
});
