import { HostProvider } from '@k8ordo/router/host';
import { useState } from 'react';
import type { ComponentProps, FC, ReactNode } from 'react';
import { expect } from 'storybook/test';

import preview from '../../../../.storybook/preview';
import { ErrorBoundary } from './error-boundary';

let failing = true;

const Recommend: FC = () => {
  if (failing) {
    throw new Error('関連記事の描画に失敗しました');
  }
  return <p>関連記事</p>;
};

// k8ordo の host が新しいページの木を当てるたびに替える値を、ボタンで替える
const Navigation: FC<{ children: ReactNode }> = ({ children }) => {
  const [generation, setGeneration] = useState(0);

  return (
    <HostProvider
      navigation={{ generation, shown: { id: generation, page: null } }}
      pathname="/"
      treePathname="/"
    >
      <button
        onClick={() => {
          setGeneration((current) => current + 1);
        }}
        type="button"
      >
        別のページへ移る
      </button>
      {children}
    </HostProvider>
  );
};

const meta = preview.meta({
  title: 'app/globals/error-boundary',
  component: ErrorBoundary,
  // children は render で描くので、args の型を満たすためだけに置く
  args: { children: null } satisfies Partial<
    ComponentProps<typeof ErrorBoundary>
  >,
  render: () => (
    <Navigation>
      <p>記事の本文</p>
      <ErrorBoundary>
        <Recommend />
      </ErrorBoundary>
    </Navigation>
  ),
  beforeEach: () => {
    failing = true;
  },
});

export const ChildFails = meta.story({
  play: async ({ canvas }) => {
    await expect(await canvas.findByText('記事の本文')).toBeInTheDocument();
    await expect(canvas.queryByText('関連記事')).not.toBeInTheDocument();
  },
});

export const RecoverOnNavigation = meta.story({
  play: async ({ canvas, userEvent }) => {
    await canvas.findByText('記事の本文');

    failing = false;
    await userEvent.click(
      canvas.getByRole('button', { name: '別のページへ移る' }),
    );

    await expect(await canvas.findByText('関連記事')).toBeInTheDocument();
  },
});
