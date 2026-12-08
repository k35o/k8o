import { href } from '@k8ordo/framework';
import type { FC } from 'react';

import { orderTags } from './order-tags';
import type { TagSummary } from './order-tags';

import styles from './tags-index.module.css';

const MAJOR_COUNT = 3;

export const TagsIndex: FC<{ tags: readonly TagSummary[] }> = ({ tags }) => (
  // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari は list-style を消して flex にした ul からリストの意味を外すので、role で戻す
  <ul className={styles.root} role="list">
    {orderTags(tags).map((tag) => (
      <li key={tag.id}>
        <a
          className={styles.tag}
          data-major={tag.count >= MAJOR_COUNT}
          href={href('/tags/:id', { id: tag.id })}
        >
          {tag.name}
          <span className={styles.count}>{tag.count}</span>
        </a>
      </li>
    ))}
  </ul>
);
