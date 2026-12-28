import type { FC } from 'react';

import type { TocNode } from './toc-node';
import { TocSection } from './toc-section';

export const TocItem: FC<{
  node: TocNode;
  depth: number;
  activeId: string;
  /** 子を持つ項目を、開け閉めできる節にするか */
  isCollapsible?: boolean;
  linkClassName: string | undefined;
  onNavigate: (id: string) => void;
}> = ({
  node,
  depth,
  activeId,
  isCollapsible = false,
  linkClassName,
  onNavigate,
}) => {
  const childNodes = node.children ?? [];
  const hasChildren = childNodes.length > 0;
  const children = hasChildren && (
    <ul>
      {childNodes.map((child) => (
        <TocItem
          activeId={activeId}
          depth={depth + 1}
          key={child.text}
          linkClassName={linkClassName}
          node={child}
          onNavigate={onNavigate}
        />
      ))}
    </ul>
  );

  if (isCollapsible && hasChildren) {
    return (
      <li>
        <TocSection
          activeId={activeId}
          depth={depth}
          linkClassName={linkClassName}
          node={node}
          onNavigate={onNavigate}
        >
          {children}
        </TocSection>
      </li>
    );
  }

  return (
    <li>
      <a
        aria-current={activeId === node.text ? 'location' : undefined}
        className={linkClassName}
        data-depth={depth}
        href={`#${node.text}`}
        onClick={() => {
          onNavigate(node.text);
        }}
      >
        {node.text}
      </a>
      {children}
    </li>
  );
};
