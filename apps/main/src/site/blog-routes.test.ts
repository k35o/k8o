import { BookTextIcon } from '@k8ordo/ui/icons';
import { describe, expect, it, vi } from 'vitest';

import { OgCodeImage } from '@/components/site/og-image/og-code-image';
import { OgImage } from '@/components/site/og-image/og-image';
import {
  findBlogContent,
  findBlogDemoDocument,
  findBlogDemoScript,
  findBlogMarkdown,
  getBlogOgCode,
} from '@/features/blog/interface/queries';

import { GET as getArticleMarkdown } from '../routes/blog/[slug]/article.md/route';
import { GET as getDemo } from '../routes/blog/[slug]/demos/[demo]/document.txt/route';
import { GET as getDemoScript } from '../routes/blog/[slug]/demos/[demo]/script.js/route';
import { GET as getOgImage } from '../routes/blog/[slug]/og.png/route';

vi.mock('@/features/blog/interface/queries', () => ({
  findBlogContent: vi.fn(),
  findBlogDemoDocument: vi.fn(),
  findBlogDemoScript: vi.fn(),
  findBlogMarkdown: vi.fn(),
  getBlogOgCode: vi.fn(),
}));
vi.mock('@/components/site/og-image/og-image', () => ({
  OgImage: vi.fn(),
}));
vi.mock('@/components/site/og-image/og-code-image', () => ({
  OgCodeImage: vi.fn(),
}));

const requestMarkdown = async (slug: string): Promise<Response> =>
  getArticleMarkdown({
    request: new Request(`http://k8ordo.localhost/blog/${slug}/article.md`),
    params: { slug },
  });

const requestOgImage = async (slug: string): Promise<Response> =>
  getOgImage({
    request: new Request(`http://k8ordo.localhost/blog/${slug}/og.png`),
    params: { slug },
  });

describe('GET /blog/:slug/article.md', () => {
  describe('正常系', () => {
    it('公開済みの記事は本文を、型を書いた markdown で返す', async () => {
      vi.mocked(findBlogMarkdown).mockResolvedValue('# タイトル\n\n本文');

      const res = await requestMarkdown('blog-a');

      expect(res.status).toBe(200);
      expect(res.headers.get('Content-Type')).toBe(
        'text/markdown; charset=utf-8',
      );
      await expect(res.text()).resolves.toBe('# タイトル\n\n本文');
    });
  });

  describe('異常系', () => {
    it('下書きや MDX の無い記事（本文が無い）は 404 を返す', async () => {
      vi.mocked(findBlogMarkdown).mockResolvedValue(null);

      const res = await requestMarkdown('draft-blog');

      expect(res.status).toBe(404);
    });

    it('記事の一覧を読めないときは 404 にせず失敗させる（ビルドを止める）', async () => {
      vi.mocked(findBlogMarkdown).mockRejectedValue(
        new Error('DB に繋がらない'),
      );

      await expect(requestMarkdown('blog-a')).rejects.toThrow(
        'DB に繋がらない',
      );
    });
  });
});

const requestDemo = async (slug: string, demo: string): Promise<Response> =>
  getDemo({
    request: new Request(
      `http://k8ordo.localhost/blog/${slug}/demos/${demo}/document.txt`,
    ),
    params: { slug, demo },
  });

describe('GET /blog/:slug/demos/:demo/document.txt', () => {
  describe('正常系', () => {
    it('例の文書を、URL を直に開いても動かない text/plain で返す', async () => {
      vi.mocked(findBlogDemoDocument).mockResolvedValue('<!doctype html>');

      const res = await requestDemo('blog-a', 'dots');

      expect(res.status).toBe(200);
      expect(res.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
      await expect(res.text()).resolves.toBe('<!doctype html>');
      expect(findBlogDemoDocument).toHaveBeenCalledWith('blog-a', 'dots');
    });
  });

  describe('異常系', () => {
    it('下書きの記事や記事に無い例（文書が無い）は 404 を返す', async () => {
      vi.mocked(findBlogDemoDocument).mockResolvedValue(null);

      const res = await requestDemo('blog-a', 'missing');

      expect(res.status).toBe(404);
    });
  });
});

const requestDemoScript = async (
  slug: string,
  demo: string,
): Promise<Response> =>
  getDemoScript({
    request: new Request(
      `http://k8ordo.localhost/blog/${slug}/demos/${demo}/script.js`,
    ),
    params: { slug, demo },
  });

describe('GET /blog/:slug/demos/:demo/script.js', () => {
  describe('正常系', () => {
    it.each(['console.log(1);', ''])(
      '例の js（%j）を、module で読める型で返す',
      async (script) => {
        vi.mocked(findBlogDemoScript).mockResolvedValue(script);

        const res = await requestDemoScript('blog-a', 'dots');

        expect(res.status).toBe(200);
        expect(res.headers.get('Content-Type')).toBe(
          'text/javascript; charset=utf-8',
        );
        await expect(res.text()).resolves.toBe(script);
        expect(findBlogDemoScript).toHaveBeenCalledWith('blog-a', 'dots');
      },
    );
  });

  describe('異常系', () => {
    it('下書きの記事や記事に無い例は 404 を返す', async () => {
      vi.mocked(findBlogDemoScript).mockResolvedValue(null);

      const res = await requestDemoScript('blog-a', 'missing');

      expect(res.status).toBe(404);
    });
  });
});

describe('GET /blog/:slug/og.png', () => {
  describe('正常系', () => {
    it('OG のコードがある記事は、題とコードとブログの区分で描いた画像をそのまま返す', async () => {
      vi.mocked(findBlogContent).mockResolvedValue({
        id: 1,
        slug: 'blog-a',
        tags: [],
        slidesHref: null,
        title: 'タイトル',
        description: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      });
      const code = { lang: 'ts', code: 'const a = 1;' };
      const image = new Response('png', {
        headers: { 'Content-Type': 'image/png' },
      });
      vi.mocked(getBlogOgCode).mockResolvedValue(code);
      vi.mocked(OgCodeImage).mockResolvedValue(image);

      const res = await requestOgImage('blog-a');

      expect(res).toBe(image);
      expect(OgCodeImage).toHaveBeenCalledWith({
        title: 'タイトル',
        code,
        icon: BookTextIcon,
        label: 'Blog',
      });
    });

    it('OG のコードが無い記事は、題とブログの区分で描いた画像をそのまま返す', async () => {
      vi.mocked(findBlogContent).mockResolvedValue({
        id: 1,
        slug: 'blog-a',
        tags: [],
        slidesHref: null,
        title: 'タイトル',
        description: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      });
      const image = new Response('png', {
        headers: { 'Content-Type': 'image/png' },
      });
      vi.mocked(getBlogOgCode).mockResolvedValue(null);
      vi.mocked(OgImage).mockResolvedValue(image);

      const res = await requestOgImage('blog-a');

      expect(res).toBe(image);
      expect(OgImage).toHaveBeenCalledWith({
        title: 'タイトル',
        icon: BookTextIcon,
        label: 'Blog',
      });
    });
  });

  describe('異常系', () => {
    it('記事が無い slug は 404 を返し、OG のコードを読みに行かない（MDX を読むと ENOENT で落ちるため）', async () => {
      vi.mocked(findBlogContent).mockResolvedValue(null);

      const res = await requestOgImage('missing-blog');

      expect(res.status).toBe(404);
      expect(getBlogOgCode).not.toHaveBeenCalled();
    });
  });
});
