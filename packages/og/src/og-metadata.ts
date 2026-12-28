import { Parser } from 'htmlparser2';

export type OgMetadata = {
  title: string | undefined;
  description: string | undefined;
  imageUrl: string | undefined;
};

// 数 MB のページもあるので DOM は作らず、meta と最初の title だけを拾う
const collectHead = (
  html: string,
): { metas: Map<string, string>; title: string | undefined } => {
  const metas = new Map<string, string>();
  const titles: string[] = [];
  let inTitle = false;
  const parser = new Parser({
    onopentag(name, attributes) {
      if (name === 'title') {
        inTitle = true;
        titles.push('');
        return;
      }
      if (name !== 'meta') {
        return;
      }
      const key = (attributes['property'] ?? attributes['name'])?.toLowerCase();
      const { content } = attributes;
      if (key !== undefined && content !== undefined && !metas.has(key)) {
        metas.set(key, content);
      }
    },
    ontext(text) {
      if (inTitle && titles.length === 1) {
        titles[0] += text;
      }
    },
    onclosetag(name) {
      if (name === 'title') {
        inTitle = false;
      }
    },
  });
  parser.end(html);
  return { metas, title: titles[0]?.trim() };
};

export const parseOgMetadata = (html: string, baseUrl?: string): OgMetadata => {
  const { metas, title: docTitle } = collectHead(html);

  const pick = (...keys: string[]): string | undefined => {
    for (const key of keys) {
      const value = metas.get(key);
      if (value !== undefined && value.trim() !== '') {
        return value.trim();
      }
    }
    return undefined;
  };

  const title =
    pick('og:title', 'twitter:title') ??
    (docTitle === '' ? undefined : docTitle);

  const description = pick(
    'og:description',
    'twitter:description',
    'description',
  );

  let imageUrl = pick(
    'og:image',
    'og:image:url',
    'og:image:secure_url',
    'twitter:image',
    'twitter:image:src',
  );
  if (imageUrl !== undefined && baseUrl !== undefined) {
    try {
      imageUrl = new URL(imageUrl, baseUrl).toString();
    } catch {
      // 解決できない画像 URL はそのまま返す
    }
  }

  return { title, description, imageUrl };
};

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest;
  describe('parseOgMetadata', () => {
    describe('正常系', () => {
      it('og:title / og:description / og:image を抽出する', () => {
        const html = `
          <meta property="og:title" content="記事タイトル" />
          <meta property="og:description" content="記事の説明" />
          <meta property="og:image" content="https://example.com/og.png" />
        `;
        expect(parseOgMetadata(html)).toEqual({
          title: '記事タイトル',
          description: '記事の説明',
          imageUrl: 'https://example.com/og.png',
        });
      });

      it('属性の並び順が content 先でも抽出できる', () => {
        const html =
          '<meta content="https://example.com/og.png" property="og:image">';
        expect(parseOgMetadata(html).imageUrl).toBe(
          'https://example.com/og.png',
        );
      });

      it('シングルクォートの属性でも抽出できる', () => {
        const html = "<meta property='og:title' content='シングル'>";
        expect(parseOgMetadata(html).title).toBe('シングル');
      });

      it('HTMLエンティティをデコードする', () => {
        const html =
          '<meta property="og:title" content="a &amp; b &#39;c&#39; &lt;d&gt;">';
        expect(parseOgMetadata(html).title).toBe("a & b 'c' <d>");
      });

      it('名前の付いた実体参照もデコードする', () => {
        const html = '<meta property="og:title" content="It&rsquo;s &mdash;">';
        expect(parseOgMetadata(html).title).toBe('It’s —');
      });

      it('content にそのまま書かれた > で値を切らない', () => {
        const html =
          '<meta property="og:title" content="Use the <dialog> element">';
        expect(parseOgMetadata(html).title).toBe('Use the <dialog> element');
      });

      it('コメントとスクリプトの中の meta を読まない', () => {
        const html = `
          <!-- <meta property="og:title" content="古い題"> -->
          <script>const a = '<meta property="og:title" content="別の題">';</script>
          <meta property="og:title" content="今の題">
        `;
        expect(parseOgMetadata(html).title).toBe('今の題');
      });
    });

    describe('フォールバック', () => {
      it('og:title が無ければ twitter:title を使う', () => {
        const html = '<meta name="twitter:title" content="Twitterタイトル">';
        expect(parseOgMetadata(html).title).toBe('Twitterタイトル');
      });

      it('og:title も twitter:title も無ければ <title> を使う', () => {
        const html = '<head><title>ドキュメントタイトル</title></head>';
        expect(parseOgMetadata(html).title).toBe('ドキュメントタイトル');
      });

      it('<title> が複数あれば最初のものを使う', () => {
        const html =
          '<head><title>ページの題</title></head><body><svg><title>図の題</title></svg></body>';
        expect(parseOgMetadata(html).title).toBe('ページの題');
      });

      it('og:description が無ければ name="description" を使う', () => {
        const html = '<meta name="description" content="標準の説明">';
        expect(parseOgMetadata(html).description).toBe('標準の説明');
      });
    });

    describe('相対URLの解決', () => {
      it('baseUrl を渡すと相対 og:image を絶対 URL に解決する', () => {
        const html = '<meta property="og:image" content="/images/og.png">';
        expect(
          parseOgMetadata(html, 'https://example.com/blog/post').imageUrl,
        ).toBe('https://example.com/images/og.png');
      });

      it('baseUrl が無ければ相対パスのまま返す', () => {
        const html = '<meta property="og:image" content="/images/og.png">';
        expect(parseOgMetadata(html).imageUrl).toBe('/images/og.png');
      });
    });

    describe('エッジケース', () => {
      it('該当するメタが無ければ全て undefined を返す', () => {
        expect(parseOgMetadata('<html><body>no meta</body></html>')).toEqual({
          title: undefined,
          description: undefined,
          imageUrl: undefined,
        });
      });

      it('content が空文字のメタは無視する', () => {
        const html = '<meta property="og:title" content="">';
        expect(parseOgMetadata(html).title).toBeUndefined();
      });

      it('範囲外の数値の実体参照は、置き換え文字にして読み続ける', () => {
        const html =
          '<meta property="og:title" content="壊れた &#9999999999; 実体">';
        expect(parseOgMetadata(html).title).toBe('壊れた \u{FFFD} 実体');
      });
    });
  });
}
