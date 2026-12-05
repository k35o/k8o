import { join } from 'node:path';
import { cwd } from 'node:process';

import { PDF_DECK_MANIFEST } from '@repo/talk-deck/files';

import { CONTENT_DIR } from '@/shared/site/content-dir';

export const deckMdxPath = (slug: string): string =>
  join(CONTENT_DIR, `talks/${slug}/content.mdx`);

// PDF から作ったデッキは、ビルドの前にストアから public/talks/<slug>/ へ取り込まれる
export const pdfDeckPath = (slug: string): string =>
  join(cwd(), `public/talks/${slug}`, PDF_DECK_MANIFEST);
