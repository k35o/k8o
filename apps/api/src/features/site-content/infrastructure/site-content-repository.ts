import { db } from '@repo/database';

type TagRef = { id: number; name: string };

type PublishedBlogRow = {
  id: number;
  slug: string;
  blogTag: Array<{ blogId: number; tagId: number; tag: TagRef }>;
};

type TagRow = {
  id: number;
  name: string;
  blogTag: Array<{
    blogId: number;
    tagId: number;
    blog: { id: number; published: boolean };
  }>;
  talkTag: Array<{ talkId: number }>;
};

type TalkRow = {
  id: number;
  title: string;
  slug: string | null;
  deckPublishedAt: string | null;
  eventUrl: string;
  eventName: string;
  eventDate: string;
  eventLocation: string | null;
  slideUrl: string | null;
  blogId: number | null;
  blog: { id: number; slug: string; published: boolean } | null;
  talkTag: Array<{ talkId: number; tagId: number; tag: TagRef }>;
};

export const findPublishedBlogRows = (): Promise<PublishedBlogRow[]> =>
  db.query.blogs.findMany({
    columns: { id: true, slug: true },
    where: (blog, { eq }) => eq(blog.published, true),
    with: {
      blogTag: { with: { tag: { columns: { id: true, name: true } } } },
    },
    orderBy: (blog, { desc }) => [desc(blog.createdAt), desc(blog.id)],
  });

export const findTagRows = (): Promise<TagRow[]> =>
  db.query.tags.findMany({
    columns: { id: true, name: true },
    with: {
      blogTag: {
        with: { blog: { columns: { id: true, published: true } } },
      },
      talkTag: { columns: { talkId: true } },
    },
    orderBy: (tag, { asc }) => asc(tag.name),
  });

export const findTalkRows = (): Promise<TalkRow[]> =>
  db.query.talks.findMany({
    with: {
      blog: { columns: { id: true, slug: true, published: true } },
      talkTag: { with: { tag: { columns: { id: true, name: true } } } },
    },
    orderBy: (talk, { desc }) => [desc(talk.eventDate), desc(talk.id)],
  });
