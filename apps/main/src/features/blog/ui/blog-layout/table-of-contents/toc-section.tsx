import { IconButton } from '@k8ordo/ui';
import { ChevronRightIcon } from '@k8ordo/ui/icons';
import { useId, useState } from 'react';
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
  onNavigate: (id: string) => void;
  children: ReactNode;
}> = ({ node, depth, activeId, linkClassName, onNavigate, children }) => {
  const contentId = useId();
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
    <>
      <div className={styles.row}>
        <a
          aria-current={isCurrent ? 'location' : undefined}
          className={cn(linkClassName, styles.link)}
          data-depth={depth}
          href={`#${node.text}`}
          onClick={() => {
            onNavigate(node.text);
          }}
        >
          {node.text}
        </a>
        <IconButton
          aria-controls={contentId}
          aria-expanded={isOpen}
          label={`${node.text}の中の見出し`}
          onClick={() => {
            setIsOpen(!isOpen);
          }}
        >
          <span className={styles.icon}>
            <ChevronRightIcon size="sm" />
          </span>
        </IconButton>
      </div>
      <div hidden={!isOpen} id={contentId}>
        {children}
      </div>
    </>
  );
};
