import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { askClaude } from './ask-claude.ts';

const QUESTION = {
  model: 'claude-sonnet-5-5',
  system: '指示',
  prompt: '記事',
  max_tokens: 100,
};

const fetchMock = vi.fn<typeof fetch>();

const sentRequest = (): Request =>
  new Request(...(fetchMock.mock.calls[0] ?? ['about:blank']));

const message = (body: Record<string, unknown>): Response =>
  Response.json({
    id: 'msg_1',
    type: 'message',
    role: 'assistant',
    model: 'claude-sonnet-5-5',
    content: [],
    stop_reason: 'end_turn',
    stop_details: null,
    stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
    ...body,
  });

const apiError = (status: number, type: string): Response =>
  Response.json(
    { type: 'error', error: { type, message: type } },
    { status, headers: { 'retry-after-ms': '1' } },
  );

describe('askClaude', () => {
  beforeEach(() => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  describe('正常系', () => {
    it('指示と本文を分けて送り、拒否されたときの切り替えを API に任せる', async () => {
      fetchMock.mockResolvedValue(message({}));

      await askClaude(QUESTION);

      const request = sentRequest();
      expect(request.headers.get('anthropic-beta')).toBe(
        'server-side-fallback-2026-07-01',
      );
      await expect(request.json()).resolves.toStrictEqual({
        model: 'claude-sonnet-5-5',
        system: '指示',
        max_tokens: 100,
        messages: [{ role: 'user', content: '記事' }],
        fallbacks: 'default',
      });
    });

    it('考えた内容を除き、分かれて届いた文をつないで返す', async () => {
      fetchMock.mockResolvedValue(
        message({
          content: [
            { type: 'thinking', thinking: '考え', signature: 's' },
            { type: 'text', text: '前半' },
            { type: 'text', text: '後半' },
          ],
        }),
      );

      await expect(askClaude(QUESTION)).resolves.toStrictEqual({
        stop_details: null,
        stop_reason: 'end_turn',
        text: '前半後半',
      });
    });
  });

  describe('異常系', () => {
    it('拒否された答えは、理由を付けて返す', async () => {
      const stopDetails = {
        type: 'refusal',
        category: 'cyber',
        explanation: null,
      };
      fetchMock.mockResolvedValue(
        message({ stop_reason: 'refusal', stop_details: stopDetails }),
      );

      await expect(askClaude(QUESTION)).resolves.toStrictEqual({
        stop_details: stopDetails,
        stop_reason: 'refusal',
        text: '',
      });
    });

    it('鍵が通らなければ、やり直さずに投げる', async () => {
      fetchMock.mockResolvedValue(apiError(401, 'authentication_error'));

      await expect(askClaude(QUESTION)).rejects.toThrow('authentication_error');
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('混み合っているときは1回だけやり直し、だめなら投げる', async () => {
      fetchMock
        .mockResolvedValueOnce(apiError(529, 'overloaded_error'))
        .mockResolvedValueOnce(apiError(529, 'overloaded_error'));

      await expect(askClaude(QUESTION)).rejects.toThrow('overloaded_error');
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('60秒たっても答えが届かなければ、やり直さずに投げる', async () => {
      const deadline = new AbortController();
      const timeout = vi
        .spyOn(AbortSignal, 'timeout')
        .mockReturnValue(deadline.signal);
      fetchMock.mockImplementation(
        (_, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(new DOMException('aborted', 'AbortError'));
            });
            deadline.abort();
          }),
      );

      await expect(askClaude(QUESTION)).rejects.toThrow('aborted');
      expect(timeout).toHaveBeenCalledWith(60_000);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      timeout.mockRestore();
    });
  });
});
