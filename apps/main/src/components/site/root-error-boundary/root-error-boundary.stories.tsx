import { HostProvider } from '@k8ordo/router/host';
import { HttpResponse, http } from 'msw/http';
import { useState } from 'react';
import type { ComponentProps, FC, ReactNode } from 'react';
import { expect, fn, waitFor } from 'storybook/test';

import preview from '../../../../.storybook/preview';
import {
  LACKING_BASELINE_CHECKS,
  lackBaseline,
} from '../browser-support-notice/lack-baseline-story';
import { RootErrorBoundary } from './root-error-boundary';

const REPORTS_URL = 'https://api.k8o.me/public/reports';

const receivedReports = fn<(reports: unknown) => void>();

let failing = true;

const Shell: FC = () => {
  if (failing) {
    throw new Error('ヘッダーの描画に失敗しました');
  }
  return <p>ヘッダー</p>;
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
  title: 'app/globals/root-error-boundary',
  component: RootErrorBoundary,
  // children は render で描くので、args の型を満たすためだけに置く
  args: {
    children: null,
    features: [],
  } satisfies Partial<ComponentProps<typeof RootErrorBoundary>>,
  render: ({ features }) => (
    <RootErrorBoundary features={features}>
      <Shell />
    </RootErrorBoundary>
  ),
  beforeEach: ({ msw }) => {
    failing = true;
    receivedReports.mockClear();
    msw.use(
      http.post(REPORTS_URL, async ({ request }) => {
        receivedReports(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );
  },
});

export const ShellFails = meta.story({
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole('heading', {
        level: 1,
        name: '問題が発生しました',
      }),
    ).toBeInTheDocument();
    await expect(
      canvas.getByText('Error: ヘッダーの描画に失敗しました'),
    ).toBeInTheDocument();
    await expect(canvas.queryByText('ヘッダー')).not.toBeInTheDocument();
    await expect(document.title).toBe('問題が発生しました | k8o');
    await waitFor(async () => {
      await expect(receivedReports).toHaveBeenCalledOnce();
    });
    await expect(receivedReports.mock.calls[0]?.[0]).toMatchObject([
      {
        type: 'client-error',
        body: { message: 'ヘッダーの描画に失敗しました' },
      },
    ]);
  },
});

export const UnsupportedBrowser = meta.story({
  args: { features: LACKING_BASELINE_CHECKS.features },
  beforeEach: lackBaseline,
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole('heading', {
        level: 1,
        name: 'お使いのブラウザでは表示できません',
      }),
    ).toBeInTheDocument();
    await expect(document.title).toBe(
      'お使いのブラウザでは表示できません | k8o',
    );
    await expect(
      canvas.queryByRole('button', { name: '再試行' }),
    ).not.toBeInTheDocument();
    await expect(canvas.getByText('getAllRecords()')).toBeInTheDocument();
    await expect(
      canvas.getByText('Error: ヘッダーの描画に失敗しました'),
    ).toBeInTheDocument();
  },
});

export const UnsupportedBrowserOnMobile = meta.story({
  args: {
    features: [
      {
        featureId: 'temporal',
        name: 'Temporal',
        support: [
          { browser: 'chrome', version: '144' },
          { browser: 'chrome_android', version: '144' },
          { browser: 'edge', version: '144' },
          { browser: 'firefox', version: '139' },
          { browser: 'firefox_android', version: '139' },
          { browser: 'safari', version: '27.3' },
          { browser: 'safari_ios', version: '27.3' },
        ],
      },
      ...LACKING_BASELINE_CHECKS.features,
    ],
  },
  globals: { viewport: { value: 'mobile1' }, theme: 'dark' },
  beforeEach: () => {
    const temporal = Object.getOwnPropertyDescriptor(globalThis, 'Temporal');
    if (temporal === undefined) {
      throw new Error('Temporal が無い');
    }
    Reflect.deleteProperty(globalThis, 'Temporal');
    const restoreBaseline = lackBaseline();
    return () => {
      restoreBaseline();
      Object.defineProperty(globalThis, 'Temporal', temporal);
    };
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText('Temporal')).toBeInTheDocument();
    await expect(canvas.getByText('getAllRecords()')).toBeInTheDocument();
  },
});

export const RetryAfterRecovery = meta.story({
  play: async ({ canvas, userEvent }) => {
    await canvas.findByRole('heading', {
      level: 1,
      name: '問題が発生しました',
    });

    failing = false;
    await userEvent.click(canvas.getByRole('button', { name: '再試行' }));

    await expect(await canvas.findByText('ヘッダー')).toBeInTheDocument();
  },
});

export const RecoverOnNavigation = meta.story({
  render: ({ features }) => (
    <Navigation>
      <RootErrorBoundary features={features}>
        <Shell />
      </RootErrorBoundary>
    </Navigation>
  ),
  play: async ({ canvas, userEvent }) => {
    await canvas.findByRole('heading', {
      level: 1,
      name: '問題が発生しました',
    });

    failing = false;
    await userEvent.click(
      canvas.getByRole('button', { name: '別のページへ移る' }),
    );

    await expect(await canvas.findByText('ヘッダー')).toBeInTheDocument();
  },
});
