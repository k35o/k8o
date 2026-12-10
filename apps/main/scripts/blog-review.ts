import { join } from 'node:path';
import { argv, exit, stderr, stdout } from 'node:process';

import {
  answerReviewThread,
  readReview,
} from '../src/features/blog-review/interface/review-store.ts';
import { ReviewError } from '../src/features/blog-review/interface/review.ts';

const articlePath = (slug: string): string =>
  join('apps/main/src/content/blog', slug, 'article.mdx');

const usage: () => never = () => {
  stderr.write(
    [
      '使い方:',
      '  blog-review show <slug>',
      '    反映待ちのスレッドを JSON で出す',
      '  blog-review reply <slug> <thread-id> <返事>',
      '    返事を書き、スレッドを反映済みにする',
      '',
    ].join('\n'),
  );
  exit(2);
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
      `${JSON.stringify({ article: articlePath(slug), threads }, null, 2)}\n`,
    );
    break;
  }
  case 'reply': {
    const [threadId, text] = rest;
    if (threadId === undefined || text === undefined || text.trim() === '') {
      usage();
    }
    try {
      await answerReviewThread(slug, { threadId, text: text.trim() });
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
