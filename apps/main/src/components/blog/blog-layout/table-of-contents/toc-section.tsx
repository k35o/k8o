import { ChevronRightIcon } from '@k8ordo/ui/icons';
import { useState } from 'react';
import type { FC, ReactNode } from 'react';

import { cn } from '@/shared/class-name/cn';

import { hasHeading } from './toc-node';
import type { TocNode } from './toc-node';

import styles from './toc-section.module.css';

/** もくじの節。読んでいる間は開き、ほかの節へ移ると閉じる。手での開け閉めはその間だけ優先する */
export const TocSection: FC<{
  node: TocNode;
  depth: number;
  activeId: string;
  linkClassName: string | undefined;
  children: ReactNode;
}> = ({ node, depth, activeId, linkClassName, children }) => {
  const isReading = hasHeading([node], activeId);
  const [wasReading, setWasReading] = useState(isReading);
  const [isOpen, setIsOpen] = useState(isReading);

  if (isReading !== wasReading) {
    setWasReading(isReading);
    setIsOpen(isReading);
  }

  // 閉じている間は中の項目が見えないので、節の行を現在地にする
  const isCurrent = activeId === node.text || (isReading && !isOpen);

  return (
    <details
      onToggle={(event) => {
        setIsOpen(event.currentTarget.open);
      }}
      open={isOpen}
    >
      <summary
        aria-current={isCurrent ? 'location' : undefined}
        className={cn(linkClassName, styles.summary)}
        data-depth={depth}
      >
        <span className={styles.label}>
          {node.text}
          <span aria-hidden="true" className={styles.icon}>
            <ChevronRightIcon size="sm" />
          </span>
        </span>
      </summary>
      {children}
    </details>
  );
};
