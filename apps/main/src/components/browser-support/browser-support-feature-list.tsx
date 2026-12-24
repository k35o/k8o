'use client';

import { href } from '@k8ordo/framework';
import { useAppState } from '@k8ordo/state';
import {
  Badge,
  Checkbox,
  FormControl,
  Stack,
  Tabs,
  TextField,
} from '@k8ordo/ui';
import { BookTextIcon } from '@k8ordo/ui/icons';
import { formatDate } from '@repo/date';
import { memo, useMemo } from 'react';
import type { FC } from 'react';

import { toBrowserFamilies } from '@/components/site/browser-support-status/browser-families';
import { FAMILY_ICON } from '@/components/site/browser-support-status/family-icon';
import { STATUS_META } from '@/components/site/browser-support-status/status-meta';
import type { BlogLink } from '@/features/blog/interface/queries';
import type { BrowserSupportFeedFeature } from '@/features/browser-support/interface/queries';
import { cn } from '@/shared/class-name/cn';

import { matchesFeatureFilters } from './matches-feature-filters/matches-feature-filters';
import type { StatusVisibility } from './matches-feature-filters/matches-feature-filters';
import {
  browserSupportListState,
  readFlag,
  readYear,
} from './search-params/search-params';

import styles from './browser-support-feature-list.module.css';

const RECENT_DAYS = 7;

const FeatureList: FC<{
  features: BrowserSupportFeedFeature[];
  blogMap: Record<string, BlogLink>;
  visibility: StatusVisibility;
  query: string;
  recentOnly: boolean;
  recentSince: string;
}> = memo(function FeatureList({
  features,
  blogMap,
  visibility,
  query,
  recentOnly,
  recentSince,
}) {
  const filtered = useMemo(
    () =>
      features.filter((feature) =>
        matchesFeatureFilters(feature, {
          visibility,
          query,
          recentOnly,
          recentSince,
        }),
      ),
    [features, visibility, query, recentOnly, recentSince],
  );

  if (filtered.length === 0) {
    return <p className={styles.empty}>該当する機能が見つかりません</p>;
  }

  return (
    <table className={styles.table}>
      <thead className={styles.head}>
        <tr>
          <th className={styles.headerCell} scope="col">
            機能
          </th>
          <th className={styles.headerCell} scope="col">
            状態
          </th>
          {toBrowserFamilies([]).map((family) => (
            <th className={styles.headerCell} key={family.label} scope="col">
              {family.label}
            </th>
          ))}
          <th className={cn(styles.headerCell, styles.numeric)} scope="col">
            日付
          </th>
        </tr>
      </thead>
      <tbody className={styles.rows}>
        {filtered.map((feature) => {
          const blog = blogMap[feature.featureId];
          const meta = STATUS_META[feature.status];
          return (
            <tr className={styles.row} key={feature.featureId}>
              <th className={styles.feature} scope="row">
                <span className={styles.featureContent}>
                  {blog ? (
                    <a
                      aria-label={`${feature.name}の記事を読む: ${blog.title}`}
                      className={cn(styles.name, styles.blogLink)}
                      href={href('/blog/:slug', { slug: blog.slug })}
                    >
                      <span className={styles.blogLinkText}>
                        {feature.name}
                      </span>
                      <span className={styles.blogLinkIcon}>
                        <BookTextIcon size="xs" />
                      </span>
                    </a>
                  ) : (
                    <span className={styles.name}>{feature.name}</span>
                  )}
                  <span className={styles.featureId}>{feature.featureId}</span>
                </span>
              </th>
              <td className={styles.status}>
                <Badge size="sm" label={meta.label} tone={meta.tone} />
              </td>
              {toBrowserFamilies(feature.support).map((family) => {
                const Icon = FAMILY_ICON[family.label];
                return (
                  <td
                    className={styles.version}
                    data-supported={family.supported}
                    key={family.label}
                  >
                    <span className={styles.versionContent}>
                      {Icon && (
                        <span className={styles.icon}>
                          <Icon size="sm" />
                        </span>
                      )}
                      <span className={styles.versionLabel}>
                        {family.label}
                      </span>
                      <span>
                        {family.supported
                          ? (family.version ?? '対応')
                          : '未対応'}
                      </span>
                    </span>
                  </td>
                );
              })}
              <td className={styles.date}>
                {formatDate(
                  Temporal.PlainDate.from(feature.resolvedDate),
                  'yyyy/MM/dd',
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
});

export const BrowserSupportFeatureList: FC<{
  features: BrowserSupportFeedFeature[];
  blogMap: Record<string, BlogLink>;
  currentYear: string;
  generatedAt: string;
}> = ({ features, blogMap, currentYear, generatedAt }) => {
  const [params, update] = useAppState(browserSupportListState);
  const query = params.q;
  const widely = readFlag(params.widely);
  const newly = readFlag(params.newly);
  const limited = readFlag(params.limited);
  const recentOnly = readFlag(params.recent);
  const visibility = useMemo<StatusVisibility>(
    () => ({ newly, widely, limited }),
    [newly, widely, limited],
  );
  const recentSince = Temporal.Instant.from(generatedAt)
    .toZonedDateTimeISO('UTC')
    .toPlainDate()
    .subtract({ days: RECENT_DAYS })
    .toString();

  const dataByYear = useMemo(
    () => Map.groupBy(features, (feature) => feature.resolvedDate.slice(0, 4)),
    [features],
  );
  const availableYears = useMemo(
    () => [...dataByYear.keys()].toSorted((a, b) => b.localeCompare(a)),
    [dataByYear],
  );

  const filteredCountByYear = useMemo(() => {
    const counts = new Map<string, number>();
    for (const feature of features) {
      if (
        matchesFeatureFilters(feature, {
          visibility,
          query,
          recentOnly,
          recentSince,
        })
      ) {
        const year = feature.resolvedDate.slice(0, 4);
        counts.set(year, (counts.get(year) ?? 0) + 1);
      }
    }
    return counts;
  }, [features, visibility, query, recentOnly, recentSince]);

  const defaultYear = availableYears.includes(currentYear)
    ? currentYear
    : availableYears[0];
  const selectedYear =
    defaultYear === undefined
      ? undefined
      : readYear(params.year, availableYears, defaultYear);

  return (
    <section className={styles.root}>
      <Stack gap="md">
        <div className={styles.search}>
          <FormControl
            label="検索"
            renderInput={(props) => (
              <TextField
                {...props}
                onChange={(e) => {
                  update({ q: e.target.value });
                }}
                placeholder="機能名で検索..."
                value={query}
              />
            )}
          />
        </div>
        <div className={styles.toggles}>
          <div className={styles.statusToggles}>
            <Checkbox
              label="Widely"
              changeAction={(checked) => {
                update({ widely: String(checked) });
              }}
              checked={widely}
            />
            <Checkbox
              label="Newly"
              changeAction={(checked) => {
                update({ newly: String(checked) });
              }}
              checked={newly}
            />
            <Checkbox
              label="Limited"
              changeAction={(checked) => {
                update({ limited: String(checked) });
              }}
              checked={limited}
            />
          </div>
          <Checkbox
            label="直近1週間の更新のみ"
            changeAction={(checked) => {
              update({ recent: String(checked) });
            }}
            checked={recentOnly}
          />
        </div>
      </Stack>

      {selectedYear !== undefined && (
        <Tabs.Root
          changeAction={(id) => {
            update({ year: id === defaultYear ? '' : id });
          }}
          selectedId={selectedYear}
        >
          <Tabs.List label="年を選択">
            {availableYears.map((year) => {
              const count = filteredCountByYear.get(year) ?? 0;
              return (
                <Tabs.Tab id={year} key={year}>
                  {year}
                  <span className={styles.count}>{count}</span>
                </Tabs.Tab>
              );
            })}
          </Tabs.List>
          {availableYears.map((year) => (
            <Tabs.Panel id={year} key={year}>
              <FeatureList
                blogMap={blogMap}
                features={dataByYear.get(year) ?? []}
                query={query}
                recentOnly={recentOnly}
                recentSince={recentSince}
                visibility={visibility}
              />
            </Tabs.Panel>
          ))}
        </Tabs.Root>
      )}
    </section>
  );
};
