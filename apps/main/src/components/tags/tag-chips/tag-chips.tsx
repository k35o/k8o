import { href } from '@k8ordo/framework';
import type { FC } from 'react';

import styles from './tag-chips.module.css';

export const TagChips: FC<{
  tags: ReadonlyArray<{
    id: number;
    name: string;
    count?: number;
    major?: boolean;
  }>;
}> = ({ tags }) => (
  // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari は list-style を消して flex にした ul からリストの意味を外すので、role で戻す
  <ul className={styles.root} role="list">
    {tags.map((tag) => (
      <li key={tag.id}>
        <a
          className={styles.tag}
          data-major={tag.major === true}
          href={href('/tags/:id', { id: tag.id })}
        >
          {tag.name}
          {tag.count !== undefined && (
            <span className={styles.count}>{tag.count}</span>
          )}
        </a>
      </li>
    ))}
  </ul>
);
