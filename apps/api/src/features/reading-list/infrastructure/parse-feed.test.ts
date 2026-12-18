import { describe, expect, it } from 'vitest';

import { parseFeed } from './parse-feed.ts';

const rss = (items: string, namespaces = ''): string =>
  `<?xml version="1.0"?><rss version="2.0"${namespaces}><channel><title>t</title>${items}</channel></rss>`;

const atom = (entries: string): string =>
  `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>t</title>${entries}</feed>`;

describe('parseFeed', () => {
  describe('正常系', () => {
    it('RSS の item を title・link・ISO 形式の publishedAt にする', () => {
      expect(
        parseFeed(
          rss(
            '<item><title>記事</title><link>https://example.com/a</link><pubDate>Tue, 10 Mar 2026 09:30:00 GMT</pubDate></item>',
          ),
        ),
      ).toStrictEqual([
        {
          title: '記事',
          link: 'https://example.com/a',
          publishedAt: '2026-03-10T09:30:00.000Z',
        },
      ]);
    });

    it('RSS の本文（content:encoded か description）から HTML を外し、空白を詰めて text にする', () => {
      expect(
        parseFeed(
          rss(
            [
              '<item><title>2.1.331</title><link>https://code.claude.com/docs/en/changelog#2-1-331</link>',
              '<pubDate>Mon, 23 Nov 2026 21:40:51 GMT</pubDate>',
              '<content:encoded><![CDATA[<p><strong>Added</strong></p> <ul> <li>Added <code>oidc</code> support</li> <li>Fixed a bug</li></ul>]]></content:encoded></item>',
              '<item><title>Release notes</title><link>https://platform.claude.com/docs/en/release-notes/overview#linked-billing</link>',
              '<pubDate>Tue, 17 Nov 2026 00:00:00 GMT</pubDate>',
              '<description><![CDATA[ <ul> <li>We launched <a href="https://platform.claude.com/docs">Linked billing</a> in beta.</li> </ul> ]]></description></item>',
            ].join(''),
            ' xmlns:content="http://purl.org/rss/1.0/modules/content/"',
          ),
        ),
      ).toStrictEqual([
        {
          title: '2.1.331',
          link: 'https://code.claude.com/docs/en/changelog#2-1-331',
          publishedAt: '2026-11-23T21:40:51.000Z',
          text: 'Added Added oidc support Fixed a bug',
        },
        {
          title: 'Release notes',
          link: 'https://platform.claude.com/docs/en/release-notes/overview#linked-billing',
          publishedAt: '2026-11-17T00:00:00.000Z',
          text: 'We launched Linked billing in beta.',
        },
      ]);
    });

    it('エスケープした HTML の description も、段落の境目を空白にして text にする', () => {
      expect(
        parseFeed(
          rss(
            '<item><title>記事</title><description>&lt;p&gt;one&lt;/p&gt;&lt;p&gt;two&amp;nbsp;three&lt;/p&gt;</description></item>',
          ),
        ),
      ).toStrictEqual([
        {
          title: '記事',
          link: undefined,
          publishedAt: undefined,
          text: 'one two three',
        },
      ]);
    });

    it('表のセルや pre の境目でも、前後の語をつなげずに text にする', () => {
      expect(
        parseFeed(
          rss(
            '<item><title>記事</title><description><![CDATA[<p>run:</p><pre>npx a</pre><table><tr><th>Model</th><td>Fresh</td></tr></table>]]></description></item>',
          ),
        ),
      ).toStrictEqual([
        {
          title: '記事',
          link: undefined,
          publishedAt: undefined,
          text: 'run: npx a Model Fresh',
        },
      ]);
    });

    it('script・style の中身と HTML のコメントは text に入れない', () => {
      expect(
        parseFeed(
          rss(
            '<item><title>記事</title><description><![CDATA[<style>.a > .b { color: red; }</style><p>本文</p><script>if (a <= b) go();</script><!-- <p>隠した段落</p> -->]]></description></item>',
          ),
        ),
      ).toStrictEqual([
        {
          title: '記事',
          link: undefined,
          publishedAt: undefined,
          text: '本文',
        },
      ]);
    });

    it('Atom の entry を、rel="alternate" の link と published の日付で読む', () => {
      expect(
        parseFeed(
          atom(
            [
              '<entry><title>記事</title>',
              '<link rel="self" href="https://example.com/a.atom"/>',
              '<link rel="alternate" type="text/html" href="https://example.com/a"/>',
              '<published>2026-10-08T09:00:00+09:00</published>',
              '<updated>2026-10-09T00:00:00Z</updated></entry>',
            ].join(''),
          ),
        ),
      ).toStrictEqual([
        {
          title: '記事',
          link: 'https://example.com/a',
          publishedAt: '2026-10-08T00:00:00.000Z',
        },
      ]);
    });

    it('Atom の content は、HTML でも XHTML でも境目を空白にして text にする', () => {
      expect(
        parseFeed(
          atom(
            [
              '<entry><title>html</title><link href="https://example.com/a"/>',
              '<content type="html">&lt;p&gt;one&lt;/p&gt;&lt;p&gt;two&lt;/p&gt;</content></entry>',
              '<entry><title>xhtml</title><link href="https://example.com/b"/>',
              '<content type="xhtml"><div xmlns="http://www.w3.org/1999/xhtml"><p>three</p><p>four</p></div></content></entry>',
            ].join(''),
          ),
        ),
      ).toStrictEqual([
        {
          title: 'html',
          link: 'https://example.com/a',
          publishedAt: undefined,
          text: 'one two',
        },
        {
          title: 'xhtml',
          link: 'https://example.com/b',
          publishedAt: undefined,
          text: 'three four',
        },
      ]);
    });
  });

  describe('異常系', () => {
    it('RSS 2.0 と Atom 以外のフィードは投げる', () => {
      expect(() =>
        parseFeed(
          '<?xml version="1.0"?><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><item><title>記事</title></item></rdf:RDF>',
        ),
      ).toThrow('RSS 2.0 と Atom 以外のフィードは読めない: rdf:RDF');
    });
  });

  describe('エッジケース', () => {
    it('パースできない pubDate は、保存前に呼び出し側で弾けるよう生のまま publishedAt に残す', () => {
      expect(
        parseFeed(
          rss(
            '<item><title>記事</title><link>https://example.com/a</link><pubDate>not a parsable date</pubDate></item>',
          ),
        ),
      ).toStrictEqual([
        {
          title: '記事',
          link: 'https://example.com/a',
          publishedAt: 'not a parsable date',
        },
      ]);
    });

    it('pubDate の無い item は dc:date を日付にする', () => {
      expect(
        parseFeed(
          rss(
            '<item><title>記事</title><link>https://example.com/a</link><dc:date>2026-03-10T09:30:00Z</dc:date></item>',
            ' xmlns:dc="http://purl.org/dc/elements/1.1/"',
          ),
        ),
      ).toStrictEqual([
        {
          title: '記事',
          link: 'https://example.com/a',
          publishedAt: '2026-03-10T09:30:00.000Z',
        },
      ]);
    });

    it('content:encoded が空なら description から text を作る', () => {
      expect(
        parseFeed(
          rss(
            '<item><title>記事</title><content:encoded></content:encoded><description>概要</description></item>',
            ' xmlns:content="http://purl.org/rss/1.0/modules/content/"',
          ),
        ),
      ).toStrictEqual([
        {
          title: '記事',
          link: undefined,
          publishedAt: undefined,
          text: '概要',
        },
      ]);
    });

    it('Atom の published が読めなければ updated を、どちらも読めなければ undefined を日付にする', () => {
      expect(
        parseFeed(
          atom(
            [
              '<entry><title>a</title><link href="https://example.com/a"/>',
              '<published>invalid-date</published><updated>2026-10-09T00:00:00Z</updated></entry>',
              '<entry><title>b</title><link href="https://example.com/b"/>',
              '<published>invalid-date</published><updated>invalid-date</updated></entry>',
            ].join(''),
          ),
        ),
      ).toStrictEqual([
        {
          title: 'a',
          link: 'https://example.com/a',
          publishedAt: '2026-10-09T00:00:00.000Z',
        },
        {
          title: 'b',
          link: 'https://example.com/b',
          publishedAt: undefined,
        },
      ]);
    });

    it('rel="alternate" の無い Atom の entry は、最初の link を使う', () => {
      expect(
        parseFeed(
          atom(
            '<entry><title>記事</title><link href="https://example.com/first"/><link rel="related" href="https://example.com/second"/></entry>',
          ),
        ),
      ).toStrictEqual([
        {
          title: '記事',
          link: 'https://example.com/first',
          publishedAt: undefined,
        },
      ]);
    });

    it('リンクを href ではなく中身に書いた Atom の entry も読む', () => {
      expect(
        parseFeed(
          atom(
            '<entry><title>v1.8.0</title><link> https://react-spectrum.adobe.com/releases/v1-8-0.html </link><published>2026-10-08T00:00:00.000Z</published></entry>',
          ),
        ),
      ).toStrictEqual([
        {
          title: 'v1.8.0',
          link: 'https://react-spectrum.adobe.com/releases/v1-8-0.html',
          publishedAt: '2026-10-08T00:00:00.000Z',
        },
      ]);
    });
  });
});
