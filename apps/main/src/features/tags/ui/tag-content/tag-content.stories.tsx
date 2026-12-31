import { codeCover } from '../../../../../.storybook/blog-cover-story';
import preview from '../../../../../.storybook/preview';
import { TagContent } from './tag-content';

const meta = preview.meta({
  title: 'app/tags/tag-content',
  component: TagContent,
});

export const Primary = meta.story({
  args: {
    id: 31,
    name: 'TSKaigi',
    relatedTags: [
      { id: 1, name: 'TypeScript' },
      { id: 2, name: 'React' },
      { id: 3, name: '@types/react' },
      { id: 4, name: 'useReducer' },
    ],
    talks: [
      {
        id: 1,
        title: 'useReducerの型をreducerから推論させる',
        eventUrl: 'https://example.com/event',
        eventName: 'TSKaigi 2025',
        eventDate: '2025-05-23',
        eventLocation: '東京',
        slidesHref: '/talks/tskaigi-2025',
        cover: null,
        blog: { id: 2, slug: 'tskaigi-2025' },
        tags: [
          { id: 1, name: 'TypeScript' },
          { id: 31, name: 'TSKaigi' },
        ],
      },
    ],
    blogs: [
      {
        id: 2,
        slug: 'tskaigi-2025',
        tags: ['TSKaigi', 'TypeScript', 'React'],
        title: 'TSKaigi 2025で話したuseReducerの型の話',
        description:
          'useReducerの型引数がReact 19で変わった背景と、reducerから型を推論させる書き方をまとめます。',
        year: 2025,
        publishedOn: '2025年5月30日',
        cover: codeCover(
          'const [state, dispatch] =',
          '  useReducer(reducer, 0);',
        ),
      },
      {
        id: 3,
        slug: 'tskaigi-2024',
        tags: ['TSKaigi', 'daily'],
        title: 'TSKaigi 2024に参加しました',
        description: null,
        year: 2024,
        publishedOn: '2024年5月12日',
        cover: codeCover(
          'type Result<T> =',
          '  | { ok: true; value: T }',
          '  | { ok: false };',
        ),
      },
    ],
  },
});

export const BlogsOnly = meta.story({
  args: {
    ...Primary.input.args,
    talks: [],
  },
});

export const Empty = meta.story({
  args: {
    id: 9,
    name: 'Draft',
    relatedTags: [],
    talks: [],
    blogs: [],
  },
});
