import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { SlideDeck } from './slide-deck';

describe('SlideDeck', () => {
  it('HTML には、スライドの中身の代わりに題と Talks へ戻るリンクを描く', () => {
    const html = renderToStaticMarkup(
      <SlideDeck
        qrUrl="https://k8o.me/talks/sample-deck"
        slides={[{ content: [<p key="body">1枚目の本文</p>], notes: [] }]}
        slug="sample-deck"
        title="サンプルスライド"
      />,
    );

    expect(html).toContain('サンプルスライド</h2>');
    expect(html).toContain('href="/talks"');
    expect(html).not.toContain('1枚目の本文');
  });
});
