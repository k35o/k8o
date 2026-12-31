import { join, relative } from 'node:path';
import { argv, exit, stderr, stdin, stdout } from 'node:process';
import { text as readText } from 'node:stream/consumers';

import { blogPath } from '@repo/blog/path';

import {
  answerReviewThread,
  readReview,
} from '../src/features/blog-review/interface/review-store.ts';
import {
  parseReviewReply,
  ReviewError,
} from '../src/features/blog-review/interface/review.ts';
import type { ReviewReply } from '../src/features/blog-review/interface/review.ts';

const REPO_ROOT = join(import.meta.dirname, '../../..');

const usage: () => never = () => {
  stderr.write(
    [
      '使い方:',
      '  blog-review show <slug>',
      '    反映待ちのスレッドを JSON で出す',
      '  blog-review reply <slug> <thread-id> < reply.json',
      '    標準入力の JSON で返事を書き、スレッドを反映済みにする',
      '    {"text": "<返事>", "changes": [{"before": "<直す前の MDX>", "after": "<直したあとの MDX>"}]}',
      '    直さなかったときは changes を空の配列にする',
      '',
    ].join('\n'),
  );
  exit(2);
};

const readReply = async (): Promise<ReviewReply> => {
  try {
    const value: unknown = JSON.parse(await readText(stdin));
    return parseReviewReply(value);
  } catch (error) {
    stderr.write(
      `返事の JSON を読めません: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    return exit(1);
  }
};

const [command, slug, ...rest] = argv.slice(2);

if (slug === undefined) {
  usage();
}

switch (command) {
  case 'show': {
    const review = await readReview(slug);
    const threads = review.threads.filter(({ status }) => status === 'open');
    stdout.write(
      `${JSON.stringify({ article: relative(REPO_ROOT, blogPath(slug)), threads }, null, 2)}\n`,
    );
    break;
  }
  case 'reply': {
    const [threadId] = rest;
    if (threadId === undefined || stdin.isTTY) {
      usage();
    }
    const reply = await readReply();
    try {
      await answerReviewThread(slug, { threadId, ...reply });
    } catch (error) {
      if (error instanceof ReviewError) {
        stderr.write(`${error.message}\n`);
        exit(1);
      }
      throw error;
    }
    stdout.write(`反映済みにしました: ${threadId}\n`);
    break;
  }
  default:
    usage();
}
