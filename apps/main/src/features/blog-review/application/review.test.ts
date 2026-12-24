import { describe, expect, it } from 'vitest';

import {
  addOwnerMessage,
  answerThread,
  changesOf,
  confirmThreads,
  openThread,
  parseMessageInput,
  parseOpenInput,
  parseReview,
  parseReviewReply,
  removeThread,
  ReviewError,
  ReviewShapeError,
} from './review';
import type { Review, ReviewTarget } from './review';

const target: ReviewTarget = {
  kind: 'text',
  context: 'prose',
  quote: '可逆圧縮のアルゴリズム',
  prefix: 'Metaが開発した',
  suffix: 'です。',
  heading: 'はじめに',
};

const now = new Date('2026-12-10T08:00:00.000Z');
const later = new Date('2026-12-10T09:00:00.000Z');

const change = {
  before: 'Metaが開発した可逆圧縮のアルゴリズムだ。',
  after: 'Metaが開発した可逆圧縮のアルゴリズムです。',
};

const reviewWithOpenThread = (): Review =>
  openThread(
    { threads: [] },
    { id: 'thread-1', target, text: '言い切りにしてほしい', now },
  );

const answered = (review: Review, threadId: string): Review =>
  answerThread(review, { threadId, text: '直した', changes: [], now: later });

describe('openThread', () => {
  describe('正常系', () => {
    it('k8o の依頼を最初の発言にした、反映待ちのスレッドを末尾に足す', () => {
      expect(reviewWithOpenThread()).toStrictEqual({
        threads: [
          {
            id: 'thread-1',
            target,
            status: 'open',
            messages: [
              {
                author: 'owner',
                text: '言い切りにしてほしい',
                createdAt: '2026-12-10T08:00:00.000Z',
              },
            ],
          },
        ],
      });
    });
  });
});

describe('answerThread', () => {
  describe('正常系', () => {
    it('反映待ちのスレッドに、直した所を添えた Claude の返事を足し、返事済みにする', () => {
      const review = answerThread(reviewWithOpenThread(), {
        threadId: 'thread-1',
        text: '「〜です」で言い切った',
        changes: [change],
        now: later,
      });

      expect(review.threads[0]).toStrictEqual({
        id: 'thread-1',
        target,
        status: 'answered',
        messages: [
          {
            author: 'owner',
            text: '言い切りにしてほしい',
            createdAt: '2026-12-10T08:00:00.000Z',
          },
          {
            author: 'claude',
            text: '「〜です」で言い切った',
            createdAt: '2026-12-10T09:00:00.000Z',
            changes: [change],
          },
        ],
      });
    });
  });

  describe('異常系', () => {
    it('返事済みのスレッドには、続けて返事をしない', () => {
      expect(() =>
        answerThread(answered(reviewWithOpenThread(), 'thread-1'), {
          threadId: 'thread-1',
          text: '再び',
          changes: [],
          now,
        }),
      ).toThrow(new ReviewError('not-open', 'thread-1'));
    });

    it('無いスレッドには返事をしない', () => {
      expect(() =>
        answerThread(reviewWithOpenThread(), {
          threadId: 'missing',
          text: '直した',
          changes: [],
          now,
        }),
      ).toThrow(new ReviewError('not-found', 'missing'));
    });
  });
});

describe('addOwnerMessage', () => {
  describe('正常系', () => {
    it('返事済みのスレッドに k8o が追記すると、反映待ちに戻す', () => {
      const reopened = addOwnerMessage(
        answered(reviewWithOpenThread(), 'thread-1'),
        {
          threadId: 'thread-1',
          text: 'もっと短く',
          now: later,
        },
      );

      expect(reopened.threads[0]?.status).toBe('open');
      expect(reopened.threads[0]?.messages.at(-1)).toStrictEqual({
        author: 'owner',
        text: 'もっと短く',
        createdAt: '2026-12-10T09:00:00.000Z',
      });
    });
  });

  describe('異常系', () => {
    it('無いスレッドには追記しない', () => {
      expect(() =>
        addOwnerMessage(reviewWithOpenThread(), {
          threadId: 'missing',
          text: 'もっと短く',
          now,
        }),
      ).toThrow(new ReviewError('not-found', 'missing'));
    });
  });
});

describe('removeThread', () => {
  describe('正常系', () => {
    it('指したスレッドだけを消す', () => {
      const review = openThread(reviewWithOpenThread(), {
        id: 'thread-2',
        target,
        text: '例を足してほしい',
        now,
      });

      expect(
        removeThread(review, 'thread-1').threads.map(({ id }) => id),
      ).toStrictEqual(['thread-2']);
    });
  });

  describe('異常系', () => {
    it('無いスレッドは消さずに失敗させる', () => {
      expect(() => removeThread(reviewWithOpenThread(), 'missing')).toThrow(
        new ReviewError('not-found', 'missing'),
      );
    });
  });
});

describe('confirmThreads', () => {
  describe('正常系', () => {
    it('指した反映済みのスレッドだけを消し、反映待ちのスレッドは指しても残す', () => {
      const threeThreads = openThread(
        openThread(reviewWithOpenThread(), {
          id: 'thread-2',
          target,
          text: '例を足してほしい',
          now,
        }),
        { id: 'thread-3', target, text: '短くしてほしい', now },
      );
      const review = answered(answered(threeThreads, 'thread-1'), 'thread-3');

      expect(
        confirmThreads(review, ['thread-1', 'thread-2']).threads.map(
          ({ id }) => id,
        ),
      ).toStrictEqual(['thread-2', 'thread-3']);
    });

    it('ほかのタブで確認済みにして無くなったスレッドを指しても、失敗させない', () => {
      const review = answered(reviewWithOpenThread(), 'thread-1');

      expect(confirmThreads(review, ['missing'])).toStrictEqual(review);
    });
  });
});

describe('changesOf', () => {
  describe('正常系', () => {
    it('Claude の返事が直した所を、古い返事から順につなぐ', () => {
      const second = { before: 'アルゴリズムです。', after: '方式です。' };
      const first = answerThread(reviewWithOpenThread(), {
        threadId: 'thread-1',
        text: '言い切った',
        changes: [change],
        now: later,
      });
      const reopened = addOwnerMessage(first, {
        threadId: 'thread-1',
        text: '語も変えて',
        now: later,
      });
      const review = answerThread(reopened, {
        threadId: 'thread-1',
        text: '語も変えた',
        changes: [second],
        now: later,
      });

      expect(review.threads.map(changesOf)).toStrictEqual([[change, second]]);
    });
  });
});

describe('parseReviewReply', () => {
  describe('正常系', () => {
    it('消した所は、直したあとを空の文字列で読む', () => {
      const removed = { before: change.before, after: '' };

      expect(
        parseReviewReply({ text: '消した', changes: [removed] }),
      ).toStrictEqual({ text: '消した', changes: [removed] });
    });

    it('前後の空白を除いて 4000 字の返事は読む', () => {
      const text = 'あ'.repeat(4000);

      expect(parseReviewReply({ text: ` ${text} `, changes: [] }).text).toBe(
        text,
      );
    });

    it('返事の前後の空白を落として読む', () => {
      expect(
        parseReviewReply({ text: '  直した\n', changes: [change] }),
      ).toStrictEqual({ text: '直した', changes: [change] });
    });
  });

  describe('異常系', () => {
    it('空白だけの返事は読まない', () => {
      expect(() => parseReviewReply({ text: '  ', changes: [] })).toThrow(
        /"text"/u,
      );
    });

    it.each([
      ['欠けた', undefined],
      ['null の', null],
    ])('%s changes は、直した所の無い返事として読まない', (_, changes) => {
      expect(() => parseReviewReply({ text: '直さなかった', changes })).toThrow(
        /"changes"/u,
      );
    });

    it.each([
      ['欠けた', undefined],
      ['null の', null],
    ])('%s after は、消した所として読まない', (_, after) => {
      expect(() =>
        parseReviewReply({
          text: '消した',
          changes: [{ before: change.before, after }],
        }),
      ).toThrow(/"after"/u);
    });
  });
});

describe('parseOpenInput', () => {
  describe('正常系', () => {
    it('部品を選んだ依頼を読み、知らないキーは落とす', () => {
      expect(
        parseOpenInput({
          target: {
            kind: 'block',
            label: '図',
            text: '',
            heading: null,
            extra: 1,
          },
          text: '矢印を足して',
          extra: 1,
        }),
      ).toStrictEqual({
        target: { kind: 'block', label: '図', text: '', heading: null },
        text: '矢印を足して',
      });
    });

    it('記事の始まりから終わりまでを選んだ依頼は、前後の文を空の文字列で読む', () => {
      const whole = { ...target, prefix: '', suffix: '', heading: null };

      expect(
        parseOpenInput({ target: whole, text: '短くして' }).target,
      ).toStrictEqual(whole);
    });

    it('4000 字ちょうどの依頼は読む', () => {
      const text = 'あ'.repeat(4000);

      expect(parseOpenInput({ target, text }).text).toBe(text);
    });
  });

  describe('異常系', () => {
    it('4000 字を超える依頼は読まない', () => {
      expect(() => parseOpenInput({ target, text: 'あ'.repeat(4001) })).toThrow(
        ReviewShapeError,
      );
    });

    it.each([
      ['欠けた prefix', { prefix: undefined }, /"prefix"/u],
      ['null の suffix', { suffix: null }, /"suffix"/u],
      ['欠けた heading', { heading: undefined }, /"heading"/u],
      ['空の quote', { quote: '' }, /"quote"/u],
      ['知らない context', { context: 'table' }, /"context"/u],
    ])('%s の箇所は読まない', (_, broken, path) => {
      expect(() =>
        parseOpenInput({ target: { ...target, ...broken }, text: '直して' }),
      ).toThrow(path);
    });

    it('文字でも部品でもない箇所は読まない', () => {
      expect(() =>
        parseOpenInput({
          target: { ...target, kind: 'image' },
          text: '直して',
        }),
      ).toThrow(/"kind"/u);
    });
  });
});

describe('parseMessageInput', () => {
  describe('異常系', () => {
    it('空の追記は読まない', () => {
      expect(() => parseMessageInput({ text: '' })).toThrow(ReviewShapeError);
    });
  });
});

describe('parseReview', () => {
  describe('正常系', () => {
    it('保存した形のまま読む', () => {
      const review = reviewWithOpenThread();

      expect(parseReview(structuredClone(review))).toStrictEqual(review);
    });

    it('直した所を持たない Claude の返事は、直した所が無いものとして読む', () => {
      const review = parseReview({
        threads: [
          {
            id: 'thread-1',
            target,
            status: 'answered',
            messages: [
              {
                author: 'owner',
                text: '言い切りにしてほしい',
                createdAt: '2026-12-10T08:00:00.000Z',
              },
              {
                author: 'claude',
                text: '直さなかった',
                createdAt: '2026-12-10T09:00:00.000Z',
              },
            ],
          },
        ],
      });

      expect(review.threads[0]?.messages[1]).toStrictEqual({
        author: 'claude',
        text: '直さなかった',
        createdAt: '2026-12-10T09:00:00.000Z',
        changes: [],
      });
    });
  });

  describe('異常系', () => {
    it('発言の無いスレッドは読まない', () => {
      expect(() =>
        parseReview({
          threads: [{ id: 'thread-1', target, status: 'open', messages: [] }],
        }),
      ).toThrow(/"messages"/u);
    });

    it.each([
      ['時刻でない', '昨日'],
      ['ミリ秒の無い', '2026-12-10T08:00:00Z'],
      ['暦に無い', '2026-13-10T08:00:00.000Z'],
      ['空の', ''],
    ])('%s createdAt の発言は読まない', (_, createdAt) => {
      expect(() =>
        parseReview({
          threads: [
            {
              id: 'thread-1',
              target,
              status: 'open',
              messages: [
                { author: 'owner', text: '言い切りにしてほしい', createdAt },
              ],
            },
          ],
        }),
      ).toThrow(/"createdAt"/u);
    });

    it('直した所が null の Claude の返事は、直した所が無いものとして読まない', () => {
      expect(() =>
        parseReview({
          threads: [
            {
              id: 'thread-1',
              target,
              status: 'answered',
              messages: [
                {
                  author: 'claude',
                  text: '直さなかった',
                  createdAt: '2026-12-10T09:00:00.000Z',
                  changes: null,
                },
              ],
            },
          ],
        }),
      ).toThrow(/"changes"/u);
    });

    it.each([
      ['無い', {}],
      ['null の', { threads: null }],
    ])(
      'スレッドの並びが%sファイルは、コメントの無い記事として読まない',
      (_, review) => {
        expect(() => parseReview(review)).toThrow(/"threads"/u);
      },
    );
  });
});
