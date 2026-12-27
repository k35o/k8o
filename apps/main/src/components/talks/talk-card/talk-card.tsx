import { href } from '@k8ordo/framework';
import { Anchor, Badge, Card } from '@k8ordo/ui';
import { BookTextIcon, CalendarIcon, MapPinIcon } from '@k8ordo/ui/icons';
import { dateInJapan, formatDate } from '@repo/date';
import type { FC } from 'react';

import styles from './talk-card.module.css';

export const TalkCard: FC<{
  headingType: 'h2' | 'h4';
  title: string;
  eventUrl: string;
  eventName: string;
  eventDate: string;
  eventLocation: string | null;
  // k8o.me のデッキのページ
  slidesHref: string | null;
  // k8o.me のデッキの 1 ページ目
  cover: {
    src: string;
    srcSet: string;
    width: number;
    height: number;
  } | null;
  blog: {
    id: number;
    slug: string;
  } | null;
  tags: Array<{
    id: number;
    name: string;
  }>;
}> = ({
  headingType: Title,
  title,
  eventUrl,
  eventName,
  eventDate,
  eventLocation,
  slidesHref,
  cover,
  blog,
  tags,
}) => (
  <Card>
    <div className={styles.root}>
      {cover !== null && slidesHref !== null && (
        // 同じ行き先をタイトルのリンクが持つので、表紙はポインター専用にして読み上げと Tab から外す。
        // デッキは全ページの画像を preload するので、先読みすると開かなくてもその画像がすべて届く
        <a
          aria-hidden="true"
          className={styles.cover}
          data-k8ordo-prefetch={false}
          href={slidesHref}
          tabIndex={-1}
        >
          <img
            alt=""
            className={styles.coverImage}
            height={cover.height}
            sizes="(width >= 48rem) 20rem, 100vw"
            src={cover.src}
            srcSet={cover.srcSet}
            width={cover.width}
          />
        </a>
      )}
      <div className={styles.body}>
        <div className={styles.heading}>
          <Title className={styles.title}>
            {slidesHref === null ? (
              title
            ) : (
              <Anchor data-k8ordo-prefetch={false} href={slidesHref}>
                {title}
              </Anchor>
            )}
          </Title>
          <p className={styles.event}>
            <Anchor href={eventUrl} openInNewTab>
              {eventName}
            </Anchor>
          </p>
        </div>
        <div className={styles.details}>
          <div className={styles.detail}>
            <CalendarIcon size="sm" />
            <span>{formatDate(dateInJapan(eventDate))}</span>
          </div>
          {eventLocation !== null && (
            <div className={styles.detail}>
              <MapPinIcon size="sm" />
              <span>{eventLocation}</span>
            </div>
          )}
        </div>
        {tags.length > 0 && (
          <div className={styles.tags}>
            {tags.map((tag) => (
              <a
                className={styles.tag}
                href={href('/tags/:id', { id: tag.id })}
                key={tag.id}
              >
                <Badge size="sm" label={tag.name} />
              </a>
            ))}
          </div>
        )}
        {blog !== null && (
          <p className={styles.blog}>
            <BookTextIcon size="sm" />
            <Anchor href={href('/blog/:slug', { slug: blog.slug })}>
              ブログで解説を読む
            </Anchor>
          </p>
        )}
      </div>
    </div>
  </Card>
);
