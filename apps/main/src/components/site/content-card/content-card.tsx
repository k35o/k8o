import { Badge, Heading, Card } from '@k8ordo/ui';
import { CalendarIcon, TagIcon } from '@k8ordo/ui/icons';
import type { FC, ReactNode } from 'react';

import { VisuallyHidden } from '../visually-hidden/visually-hidden';

import styles from './content-card.module.css';

type ContentCardProps = {
  href: string;
  headingType: 'h3' | 'h4';
  tags: string[];
  title: string;
  description: string | null;
  // カードの上に出す、横 5 : 縦 2 の絵やコード。無ければ同じ大きさの面に説明を出す
  cover?: ReactNode;
  publishedOn: string;
};

export const ContentCard: FC<ContentCardProps> = ({
  href,
  headingType,
  tags,
  title,
  description,
  cover = null,
  publishedOn,
}) => (
  <Card interactive>
    <div className={styles.root}>
      {cover === null ? (
        description !== null && (
          <div className={styles.face}>
            <p className={styles.description}>{description}</p>
          </div>
        )
      ) : (
        <>
          {cover}
          {description !== null && (
            <VisuallyHidden>{description}</VisuallyHidden>
          )}
        </>
      )}
      <Heading lineClamp={3} level={headingType}>
        <a className={styles.link} href={href}>
          {title}
        </a>
      </Heading>
      <div className={styles.meta}>
        {tags.length > 0 && (
          <div className={styles.tags}>
            <TagIcon size="sm" />
            {tags.map((tag) => (
              <Badge key={tag} size="sm" label={tag} />
            ))}
          </div>
        )}
        <div className={styles.date}>
          <CalendarIcon size="sm" />
          <span>公開: {publishedOn}</span>
        </div>
      </div>
    </div>
  </Card>
);
