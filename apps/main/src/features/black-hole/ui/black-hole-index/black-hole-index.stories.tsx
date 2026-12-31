import type { MDXContent } from 'mdx/types';

import preview from '../../../../../.storybook/preview';
import { BlackHoleProvider } from '../black-hole-state/black-hole-state';
import { BlackHoleIndex } from './black-hole-index';

// コンパイルした MDX と同じく、`##` を components の h2 で描く
const Mechanics: MDXContent = ({ components }) => {
  const H2 = components?.['h2'];
  const P = components?.['p'];
  if (typeof H2 !== 'function' || typeof P !== 'function') {
    throw new TypeError('h2 か p の部品がありません');
  }
  return (
    <>
      <H2>しくみ</H2>
      <P>光は重いもののそばで曲がります。</P>
      <H2>本物と変えているところ</H2>
      <P>曲げる範囲の端で、ずれを0にしています。</P>
    </>
  );
};

const meta = preview.meta({
  title: 'app/black-hole/black-hole-index',
  component: BlackHoleIndex,
  args: { Mechanics },
  decorators: [
    (Story) => (
      <BlackHoleProvider>
        <Story />
      </BlackHoleProvider>
    ),
  ],
});

export const Primary = meta.story();
