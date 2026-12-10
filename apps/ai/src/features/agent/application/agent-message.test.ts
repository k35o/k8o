import { describe, expect, it } from 'vitest';

import {
  messageTextOf,
  threadTitleFrom,
  withPreviousEnd,
  withSentAt,
} from './agent-message';
import type { AgentUIMessage } from './agent-message';

const userMessage = (text: string): AgentUIMessage => ({
  id: 'u1',
  role: 'user',
  parts: [{ type: 'text', text }],
});

const receivedUserMessage = (text: string): AgentUIMessage => ({
  id: 'u1',
  role: 'user',
  parts: [
    { type: 'data-sent-at', data: '送信日時: 2026-10-14（水）21:00 JST' },
    { type: 'text', text },
  ],
});

describe('withSentAt', () => {
  describe('正常系', () => {
    it('本文の前に、受け取った日時を日本時間で書いた文を data パーツで足す', () => {
      expect(
        withSentAt(
          userMessage('ariaNotify の記事を要約して'),
          Date.parse('2026-10-14T12:00:00.000Z'),
        ),
      ).toStrictEqual(receivedUserMessage('ariaNotify の記事を要約して'));
    });
  });

  describe('エッジケース', () => {
    it('UTC ではまだ前の日でも、日本時間の日付と曜日で書く', () => {
      expect(
        withSentAt(
          userMessage('ほかには？'),
          Date.parse('2026-10-15T16:30:00.000Z'),
        ).parts[0],
      ).toStrictEqual({
        type: 'data-sent-at',
        data: '送信日時: 2026-10-16（金）01:30 JST',
      });
    });
  });
});

const assistantMessage = (
  end: NonNullable<AgentUIMessage['metadata']>['end'],
): AgentUIMessage => ({
  id: 'a1',
  role: 'assistant',
  parts: [{ type: 'text', text: '途中までの返答' }],
  metadata: end === undefined ? {} : { end },
});

describe('withPreviousEnd', () => {
  describe('正常系', () => {
    it('前の返答が途中で止まっていれば、止まった理由を本文の前に data パーツで足す', () => {
      expect(
        withPreviousEnd(userMessage('続けて'), [
          userMessage('記事を全部読んで'),
          assistantMessage('step-limit'),
        ]),
      ).toStrictEqual({
        id: 'u1',
        role: 'user',
        parts: [
          {
            type: 'data-previous-end',
            data: '前の返答の終わり: ステップの上限に達し、途中のまま止まった',
          },
          { type: 'text', text: '続けて' },
        ],
      });
    });

    it('前の返答が最後まで終わっていれば、何も足さない', () => {
      const message = userMessage('ありがとう');

      expect(
        withPreviousEnd(message, [
          userMessage('要約して'),
          assistantMessage('completed'),
        ]),
      ).toBe(message);
    });
  });

  describe('エッジケース', () => {
    it('スレッドの最初の発言には、何も足さない', () => {
      const message = userMessage('こんにちは');

      expect(withPreviousEnd(message, [])).toBe(message);
    });
  });
});

describe('messageTextOf', () => {
  describe('エッジケース', () => {
    it('保存した送信日時は、画面に出す本文に含めない', () => {
      expect(
        messageTextOf(receivedUserMessage('ariaNotify の記事を要約して')),
      ).toBe('ariaNotify の記事を要約して');
    });
  });
});

describe('threadTitleFrom', () => {
  describe('正常系', () => {
    it('本文をそのままタイトルにする', () => {
      expect(threadTitleFrom(userMessage('ariaNotify の記事を要約して'))).toBe(
        'ariaNotify の記事を要約して',
      );
    });

    it('改行や連続する空白は1つの空白にまとめ、前後の空白を除く', () => {
      expect(threadTitleFrom(userMessage('  1行目\n\n2行目\t 3行目  '))).toBe(
        '1行目 2行目 3行目',
      );
    });
  });

  describe('エッジケース', () => {
    it('40 字を超える本文は 40 字で切り、… を付ける', () => {
      expect(threadTitleFrom(userMessage('あ'.repeat(41)))).toBe(
        `${'あ'.repeat(40)}…`,
      );
    });

    it('ちょうど 40 字の本文は切らない', () => {
      expect(threadTitleFrom(userMessage('あ'.repeat(40)))).toBe(
        'あ'.repeat(40),
      );
    });

    it('サロゲートペアの文字も 1 字と数え、途中で切らない', () => {
      expect(threadTitleFrom(userMessage('🍣'.repeat(41)))).toBe(
        `${'🍣'.repeat(40)}…`,
      );
    });

    it('保存した送信日時はタイトルに含めない', () => {
      expect(
        threadTitleFrom(receivedUserMessage('ariaNotify の記事を要約して')),
      ).toBe('ariaNotify の記事を要約して');
    });
  });
});
