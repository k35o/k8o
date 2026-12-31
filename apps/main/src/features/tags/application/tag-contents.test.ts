import { describe, expect, it } from 'vitest';

import { collectTagContents, summarizeTags } from './tag-contents';

const BLOGS = [{ id: 1 }, { id: 2 }];
const TALKS = [{ id: 3 }, { id: 4 }];

describe('summarizeTags', () => {
  describe('正常系', () => {
    it('タグごとに、MDXのある公開済みの記事の数とトークの数を返すべき', () => {
      expect(
        summarizeTags(
          [
            { id: 1, name: 'CSS', blogIds: [1, 2], talkIds: [3] },
            { id: 2, name: 'React', blogIds: [2], talkIds: [] },
          ],
          BLOGS,
        ),
      ).toStrictEqual([
        { id: 1, name: 'CSS', blogCount: 2, talkCount: 1 },
        { id: 2, name: 'React', blogCount: 1, talkCount: 0 },
      ]);
    });
  });

  describe('エッジケース', () => {
    it('MDXの無い公開済みの記事は数えないべき', () => {
      expect(
        summarizeTags(
          [
            { id: 1, name: 'CSS', blogIds: [1, 7], talkIds: [] },
            { id: 9, name: 'Draft', blogIds: [7], talkIds: [] },
          ],
          BLOGS,
        ),
      ).toStrictEqual([
        { id: 1, name: 'CSS', blogCount: 1, talkCount: 0 },
        { id: 9, name: 'Draft', blogCount: 0, talkCount: 0 },
      ]);
    });
  });
});

describe('collectTagContents', () => {
  describe('正常系', () => {
    it('タグの記事とトークを、それぞれの一覧の並びのまま返すべき', () => {
      const tag = { id: 1, name: 'CSS', blogIds: [2, 1], talkIds: [4, 3] };

      const contents = collectTagContents({
        tag,
        tags: [tag],
        blogs: BLOGS,
        talks: TALKS,
      });

      expect(contents.blogs).toStrictEqual([{ id: 1 }, { id: 2 }]);
      expect(contents.talks).toStrictEqual([{ id: 3 }, { id: 4 }]);
    });

    it('一緒に付いているタグを、一緒に付いた回数の多い順に返すべき', () => {
      const tag = { id: 1, name: 'CSS', blogIds: [1, 2], talkIds: [3] };

      const { relatedTags } = collectTagContents({
        tag,
        tags: [
          tag,
          { id: 2, name: 'HTML', blogIds: [1], talkIds: [] },
          { id: 3, name: 'color', blogIds: [1, 2], talkIds: [3] },
          { id: 4, name: 'React', blogIds: [], talkIds: [4] },
        ],
        blogs: BLOGS,
        talks: TALKS,
      });

      expect(relatedTags).toStrictEqual([
        { id: 3, name: 'color' },
        { id: 2, name: 'HTML' },
      ]);
    });

    it('一緒に付いた回数が同じなら、コンテンツの多いタグから並べるべき', () => {
      const tag = { id: 1, name: 'CSS', blogIds: [1], talkIds: [] };

      const { relatedTags } = collectTagContents({
        tag,
        tags: [
          tag,
          { id: 2, name: 'color', blogIds: [1], talkIds: [] },
          { id: 3, name: 'HTML', blogIds: [1, 2], talkIds: [] },
        ],
        blogs: BLOGS,
        talks: TALKS,
      });

      expect(relatedTags).toStrictEqual([
        { id: 3, name: 'HTML' },
        { id: 2, name: 'color' },
      ]);
    });

    it('一緒に付いた回数もコンテンツの数も同じなら、名前の順に並べるべき', () => {
      const tag = { id: 1, name: 'CSS', blogIds: [1], talkIds: [] };

      const { relatedTags } = collectTagContents({
        tag,
        tags: [
          tag,
          { id: 2, name: 'scroll', blogIds: [1], talkIds: [] },
          { id: 3, name: 'HTML', blogIds: [1], talkIds: [] },
        ],
        blogs: BLOGS,
        talks: TALKS,
      });

      expect(relatedTags).toStrictEqual([
        { id: 3, name: 'HTML' },
        { id: 2, name: 'scroll' },
      ]);
    });
  });

  describe('エッジケース', () => {
    it('MDXの無い公開済みの記事は外すべき', () => {
      const tag = { id: 9, name: 'Draft', blogIds: [7, 1], talkIds: [] };

      const contents = collectTagContents({
        tag,
        tags: [tag],
        blogs: BLOGS,
        talks: TALKS,
      });

      expect(contents.blogs).toStrictEqual([{ id: 1 }]);
    });

    it('MDXの無い公開済みの記事でだけ一緒に付いたタグは、一緒に付いているタグに含めないべき', () => {
      const tag = { id: 1, name: 'CSS', blogIds: [1, 7], talkIds: [] };

      const { relatedTags } = collectTagContents({
        tag,
        tags: [tag, { id: 2, name: 'Draft', blogIds: [7], talkIds: [] }],
        blogs: BLOGS,
        talks: TALKS,
      });

      expect(relatedTags).toStrictEqual([]);
    });

    it('一緒に付いているタグは10個までにするべき', () => {
      const tag = { id: 1, name: 'CSS', blogIds: [1], talkIds: [] };
      const others = Array.from({ length: 11 }, (_, index) => ({
        id: index + 2,
        name: `tag${(index + 10).toString()}`,
        blogIds: [1],
        talkIds: [],
      }));

      const { relatedTags } = collectTagContents({
        tag,
        tags: [tag, ...others],
        blogs: BLOGS,
        talks: TALKS,
      });

      expect(relatedTags.map((related) => related.name)).toStrictEqual([
        'tag10',
        'tag11',
        'tag12',
        'tag13',
        'tag14',
        'tag15',
        'tag16',
        'tag17',
        'tag18',
        'tag19',
      ]);
    });
  });
});
