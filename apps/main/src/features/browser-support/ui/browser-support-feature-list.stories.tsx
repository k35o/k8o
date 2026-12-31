import { expect, userEvent, within } from 'storybook/test';

import type { BrowserSupportFeedFeature } from '@/features/browser-support/interface/queries';

import preview from '../../../../.storybook/preview';
import {
  expectParamInUrl,
  mountStoryUrl,
} from '../../../../.storybook/url-state-story';
import { BrowserSupportFeatureList } from './browser-support-feature-list';
import type { FeatureArticle } from './browser-support-feature-list';

// VRTを決定的にするため実行日時ではなく固定基準日を使う。args はモジュール評価時に
// 走り mockingDate では固定できず、BrowserSupportFeatureList は generatedAt で時刻を注入されるため
const generatedAt = '2026-07-01T00:00:00.000Z';
const daysAgo = (days: number): string =>
  Temporal.PlainDate.from('2026-07-01').subtract({ days }).toString();

const allBrowsers = (version: string): BrowserSupportFeedFeature['support'] =>
  (
    [
      'chrome',
      'chrome_android',
      'edge',
      'firefox',
      'firefox_android',
      'safari',
      'safari_ios',
    ] as const
  ).map((browser) => ({ browser, version, date: '2024-01-01' }));

const chromeOnly: BrowserSupportFeedFeature['support'] = [
  { browser: 'chrome', version: '150', date: '2026-06-30' },
  { browser: 'chrome_android', version: '150', date: '2026-06-30' },
  { browser: 'edge', version: '150', date: '2026-06-30' },
];

const FEATURES: BrowserSupportFeedFeature[] = [
  {
    featureId: 'popover',
    name: 'Popover API',
    status: 'widely',
    baselineDate: daysAgo(2),
    resolvedDate: daysAgo(2),
    support: allBrowsers('114'),
  },
  {
    featureId: 'view-transitions',
    name: 'View transitions',
    status: 'widely',
    baselineDate: daysAgo(10),
    resolvedDate: daysAgo(10),
    support: allBrowsers('111'),
  },
  {
    featureId: 'font-family-math',
    name: 'Math font family',
    status: 'newly',
    baselineDate: daysAgo(3),
    resolvedDate: daysAgo(3),
    support: allBrowsers('133'),
  },
  {
    featureId: 'iterator-concat',
    name: 'Iterator.concat()',
    status: 'newly',
    baselineDate: daysAgo(10),
    resolvedDate: daysAgo(10),
    support: allBrowsers('146'),
  },
  {
    featureId: 'text-fit',
    name: 'text-fit',
    status: 'limited',
    baselineDate: null,
    resolvedDate: daysAgo(1),
    support: chromeOnly,
  },
  {
    featureId: 'scope',
    name: '@scope',
    status: 'widely',
    baselineDate: '2025-09-27',
    resolvedDate: '2025-09-27',
    support: allBrowsers('118'),
  },
  {
    featureId: 'promise-try',
    name: 'Promise.try()',
    status: 'newly',
    baselineDate: '2025-07-02',
    resolvedDate: '2025-07-02',
    support: allBrowsers('134'),
  },
];

const BLOG_MAP: Record<string, FeatureArticle> = {
  popover: { slug: 'popover', title: 'Popover APIを使ってみよう' },
  'font-family-math': {
    slug: 'font-family-math',
    title: 'font-family: mathの紹介',
  },
  scope: { slug: 'scope', title: '@scopeの使い方' },
  'promise-try': { slug: 'promise-try', title: 'Promise.try()が来た' },
};

const meta = preview.meta({
  title: 'app/browser-support/browser-support-feature-list',
  beforeEach: mountStoryUrl,
  component: BrowserSupportFeatureList,
  args: {
    features: FEATURES,
    blogMap: BLOG_MAP,
    currentYear: daysAgo(0).slice(0, 4),
    generatedAt,
  },
});

export const Primary = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('textbox', { name: '検索' }),
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('checkbox', { name: 'Widely' }),
    ).toBeChecked();
    await expect(canvas.getByRole('checkbox', { name: 'Newly' })).toBeChecked();
    await expect(
      canvas.getByRole('checkbox', { name: 'Limited' }),
    ).not.toBeChecked();
    await expect(canvas.queryByRole('row', { name: /text-fit/u })).toBeNull();
    await expect(
      canvas.getByRole('tablist', { name: '年を選択' }),
    ).toBeInTheDocument();
  },
});

export const ShowsBrowserSupport = meta.story({
  parameters: { query: 'limited=true' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // Limited の text-fit は Chrome と Edge だけが対応している
    const row = canvas.getByRole('row', { name: /text-fit/u });
    await expect(
      within(row)
        .getAllByRole('cell')
        .slice(1, 5)
        .map((cell) => cell.firstChild?.lastChild?.textContent),
    ).toStrictEqual(['150', '150', '未対応', '未対応']);
  },
});

export const FilterBySearch = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const searchInput = canvas.getByRole('textbox', { name: '検索' });
    await userEvent.type(searchInput, 'popover');
    await expect(canvas.getByText('Popover API')).toBeInTheDocument();
    await expect(canvas.queryByText('Iterator.concat()')).toBeNull();
  },
});

export const ShowLimited = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Limited' }));
    await expect(
      canvas.getByRole('row', { name: /text-fit/u }),
    ).toBeInTheDocument();
    await expect(canvas.getByText('Popover API')).toBeInTheDocument();
    await expectParamInUrl('limited', 'true');
  },
});

export const BlogLinkDisplayed = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('link', {
        name: 'Popover APIの記事を読む: Popover APIを使ってみよう',
      }),
    ).toHaveAttribute('href', '/blog/popover');
  },
});

export const EmptyResult = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const searchInput = canvas.getByRole('textbox', { name: '検索' });
    await userEvent.type(searchInput, 'zzzznotfound');
    await expect(
      canvas.getByText('該当する機能が見つかりません'),
    ).toBeInTheDocument();
  },
});

export const FilterByRecentOnly = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('checkbox', { name: '直近1週間の更新のみ' }),
    );
    await expect(canvas.getByText('Popover API')).toBeInTheDocument();
    await expect(canvas.getByText('Math font family')).toBeInTheDocument();
    await expect(canvas.queryByText('View transitions')).toBeNull();
  },
});

export const OpenWithUrlValues = meta.story({
  parameters: { query: 'widely=abc&recent=1&year=1999' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('checkbox', { name: 'Widely' }),
    ).not.toBeChecked();
    await expect(canvas.getByRole('checkbox', { name: 'Newly' })).toBeChecked();
    await expect(
      canvas.getByRole('checkbox', { name: '直近1週間の更新のみ' }),
    ).not.toBeChecked();
    await expect(canvas.getByRole('tab', { name: /^2026/u })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(canvas.queryByText('Popover API')).toBeNull();
    await expectParamInUrl('year', '1999');
  },
});

export const SwitchYear = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const tab = canvas.getByRole('tab', { name: /^2025/u });

    await userEvent.click(tab);

    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expect(await canvas.findByText('Promise.try()')).toBeInTheDocument();
    await expect(canvas.getByText('@scope')).toBeInTheDocument();
    await expect(canvas.queryByText('Popover API')).toBeNull();
    await expect(canvas.getByRole('tabpanel')).toHaveAttribute(
      'aria-labelledby',
      tab.id,
    );
  },
});

export const WriteFiltersToUrl = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const entries = navigation.entries().length;

    await userEvent.click(canvas.getByRole('checkbox', { name: 'Newly' }));
    await expectParamInUrl('newly', 'false');
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Newly' }));
    await expectParamInUrl('newly', null);

    await userEvent.click(canvas.getByRole('tab', { name: /^2025/u }));
    await expectParamInUrl('year', '2025');
    await expect(await canvas.findByText('Promise.try()')).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('tab', { name: /^2026/u }));
    await expectParamInUrl('year', null);
    // react-dom 19.3.1 は ViewTransition を始めてから DOM を替えるまで、イベントを捨て、替えるときに
    // focus を始めた時の要素へ戻す。URL はその前に変わるので、パネルが替わるのを待ってから打つ
    await expect(await canvas.findByText('Popover API')).toBeInTheDocument();

    await userEvent.type(canvas.getByRole('textbox', { name: '検索' }), 'pop');
    await expectParamInUrl('q', 'pop');
    await expect(navigation.entries()).toHaveLength(entries);
  },
});

export const WriteOverOtherKeys = meta.story({
  parameters: {
    query: 'zz=1&widely=TRUE&recent=false&year=1999&year=2025',
    vrt: { skip: true },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Newly' }));
    await expect(location.search).toMatch(
      /[?&]zz=1&widely=TRUE&newly=false&year=1999$/u,
    );
  },
});
