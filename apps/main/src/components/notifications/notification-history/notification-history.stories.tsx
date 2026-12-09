import { HttpResponse, http } from 'msw/http';
import { expect, fn, waitFor } from 'storybook/test';

import type { PushLogs } from '@/features/push-notification/interface/queries';

import preview from '../../../../.storybook/preview';
import { NotificationHistory } from './notification-history';

const PUSH_LOGS_URL = 'https://api.k8o.me/public/push-logs';

const buildTime: PushLogs = {
  logs: [
    {
      id: 2,
      kind: 'browser_support_updated',
      title: '4件の機能がBaseline Newly availableになりました',
      body: 'Newly available: CSS typed object model、Numeric factory functions、Media element pseudo-classes、devicePixelRatio',
      url: 'https://k8o.me/browser-support',
      sentAt: '2026-11-27T06:00:03.792Z',
    },
    {
      id: 1,
      kind: 'readings_updated',
      title: '11月26日(木)のReadings（13本）',
      body: 'Vite 8.4とpnpm 12.24のリリースがあり、web-featuresの更新でBaselineに入った機能も並びました。',
      url: 'https://k8o.me/reading-list#2026-11-26',
      sentAt: '2026-11-27T00:21:00.000Z',
    },
  ],
};

// ビルドのあと、reading-list の同期の通知が1件届いた
const latest: PushLogs = {
  logs: [
    {
      id: 3,
      kind: 'readings_updated',
      title: '11月28日(土)のReadings（3本）',
      body: 'CSSの解説記事が中心の日で、light-dark()の使い方をまとめた記事がありました。',
      url: 'https://k8o.me/reading-list#2026-11-28',
      sentAt: '2026-11-29T00:21:00.000Z',
    },
    ...buildTime.logs,
  ],
};

const requested = fn();

const meta = preview.meta({
  title: 'app/notifications/notification-history',
  component: NotificationHistory,
  args: { pushLogs: buildTime },
  beforeEach: () => {
    requested.mockClear();
  },
});

export const Replaced = meta.story({
  beforeEach: ({ msw }) => {
    msw.use(http.get(PUSH_LOGS_URL, () => HttpResponse.json(latest)));
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText('11月28日(土)のReadings（3本）'),
    ).toBeInTheDocument();
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3);
  },
});

// 届いた日ごとに見出しを立て、その日の通知をまとめる
export const GroupsByDay = meta.story({
  args: { pushLogs: latest },
  beforeEach: ({ msw }) => {
    msw.use(http.get(PUSH_LOGS_URL, () => HttpResponse.json(latest)));
  },
  play: async ({ canvas }) => {
    await expect(
      canvas
        .getAllByRole('heading', { level: 4 })
        .map((heading) => heading.textContent),
    ).toStrictEqual(['11月29日(日)', '11月27日(金)']);
  },
});

// 通知の行き先は、このサイトの中のパスでリンクする
export const LinksToSitePath = meta.story({
  beforeEach: ({ msw }) => {
    msw.use(http.get(PUSH_LOGS_URL, () => HttpResponse.json(buildTime)));
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('link', { name: '11月26日(木)のReadings（13本）' }),
    ).toHaveAttribute('href', '/reading-list#2026-11-26');
    await expect(
      canvas.getByRole('link', {
        name: '4件の機能がBaseline Newly availableになりました',
      }),
    ).toHaveAttribute('href', '/browser-support');
  },
});

export const KeepsBuildTimeOnFailure = meta.story({
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(PUSH_LOGS_URL, () => {
        requested();
        return HttpResponse.json(
          { ok: false, error: 'internal_error' },
          { status: 500 },
        );
      }),
    );
  },
  play: async ({ canvas }) => {
    // 前の Story が遅れて出したリクエストも同じ handler に届くので、回数は数えず届いたことだけを待つ
    await waitFor(async () => {
      await expect(requested).toHaveBeenCalled();
    });
    await expect(canvas.getAllByRole('listitem')).toHaveLength(2);
    await expect(
      canvas.getByText('4件の機能がBaseline Newly availableになりました'),
    ).toBeInTheDocument();
    await expect(
      canvas.queryByText('11月28日(土)のReadings（3本）'),
    ).not.toBeInTheDocument();
  },
});

export const Empty = meta.story({
  args: { pushLogs: { logs: [] } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText('まだ通知の履歴はありません。'),
    ).toBeInTheDocument();
  },
});

const otherSiteUrls: PushLogs = {
  logs: [
    {
      id: 2,
      kind: 'readings_updated',
      title: '11月26日(木)のReadings（13本）',
      body: 'Vite 8.4とpnpm 12.24のリリースがありました。',
      url: 'https://example.com/reading-list',
      sentAt: '2026-11-27T00:21:00.000Z',
    },
    {
      id: 1,
      kind: 'readings_updated',
      title: '11月25日(水)のReadings（15本）',
      body: 'Reactまわりのセキュリティ情報が目立ちました。',
      // oxlint-disable-next-line eslint/no-script-url -- リンクにしないことを確かめる値
      url: 'javascript:alert(1)',
      sentAt: '2026-11-26T00:21:00.000Z',
    },
  ],
};

// 異常系: このサイトの外を指す URL はリンクにしない
export const SkipsOtherSiteUrl = meta.story({
  parameters: { vrt: { skip: true } },
  args: { pushLogs: otherSiteUrls },
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(PUSH_LOGS_URL, () => {
        requested();
        return HttpResponse.json(otherSiteUrls);
      }),
    );
  },
  play: async ({ canvas }) => {
    // 前の Story が遅れて出したリクエストも同じ handler に届くので、回数は数えず届いたことだけを待つ
    await waitFor(async () => {
      await expect(requested).toHaveBeenCalled();
    });
    await expect(
      canvas.getByText('11月26日(木)のReadings（13本）'),
    ).toBeInTheDocument();
    await expect(canvas.queryByRole('link')).not.toBeInTheDocument();
  },
});

export const ReplacedFromEmpty = meta.story({
  args: { pushLogs: { logs: [] } },
  beforeEach: ({ msw }) => {
    msw.use(http.get(PUSH_LOGS_URL, () => HttpResponse.json(latest)));
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText('11月28日(土)のReadings（3本）'),
    ).toBeInTheDocument();
    await expect(
      canvas.queryByText('まだ通知の履歴はありません。'),
    ).not.toBeInTheDocument();
  },
});
