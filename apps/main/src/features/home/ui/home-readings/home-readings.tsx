'use client';

import { useResource } from '@k8ordo/effects';
import { href } from '@k8ordo/framework';
import { ListIcon } from '@k8ordo/ui/icons';
import { formatDate } from '@repo/date';
import type { FC } from 'react';

import { NewTabMark } from '@/components/site/new-tab-mark/new-tab-mark';
import { isHttpUrl } from '@/shared/url/is-http-url';

import {
  HomePanel,
  HomePanelSkeleton,
  SkeletonLine,
} from '../home-panel/home-panel';
import { latestReadingDay } from './latest-reading-source';
import type { ReadingDay } from './latest-reading-source';

import styles from './home-readings.module.css';

const HEADING = {
  title: 'Readings',
  icon: <ListIcon size="sm" />,
  tone: 'readings',
} as const;

const Pick: FC<{ article: ReadingDay['picks'][number]['article'] }> = ({
  article,
}) => (
  <li className={styles.pick}>
    {isHttpUrl(article.url) ? (
      <a
        className={styles.pickTitle}
        href={article.url}
        rel="noopener noreferrer"
        target="_blank"
      >
        {article.title}
        <NewTabMark />
      </a>
    ) : (
      <p className={styles.pickTitle}>{article.title}</p>
    )}
    <p className={styles.source}>{article.sourceTitle}</p>
  </li>
);

export const HomeReadings: FC = () => {
  const day = useResource(latestReadingDay, 'all');
  if (day === null) {
    return null;
  }
  return (
    <HomePanel
      {...HEADING}
      meta={
        <p className={styles.meta}>
          <time dateTime={day.date}>
            {formatDate(Temporal.PlainDate.from(day.date), 'M月d日(E)')}
          </time>
          ・{day.articleCount}件
        </p>
      }
      more={{
        href: `${href('/reading-list')}#${day.date}`,
        label: 'この日のReadingsを見る',
      }}
    >
      {day.overview !== null && (
        <p className={styles.overview}>{day.overview}</p>
      )}
      {day.picks.length > 0 && (
        <div className={styles.picks}>
          <h3 className={styles.label}>注目の記事</h3>
          <ul className={styles.pickList}>
            {day.picks.map(({ article }) => (
              <Pick article={article} key={article.id} />
            ))}
          </ul>
        </div>
      )}
    </HomePanel>
  );
};

export const HomeReadingsSkeleton: FC = () => (
  <HomePanelSkeleton {...HEADING}>
    <SkeletonLine width="full" />
    <SkeletonLine width="full" />
    <SkeletonLine width="long" />
    <SkeletonLine width="short" />
    <SkeletonLine width="full" />
    <SkeletonLine width="long" />
    <SkeletonLine width="full" />
    <SkeletonLine width="long" />
  </HomePanelSkeleton>
);
