'use client';

import {
  addTransitionType,
  Children,
  createContext,
  isValidElement,
  startTransition,
  use,
  useId,
  useState,
  ViewTransition,
} from 'react';
import type { FC, KeyboardEvent, ReactNode } from 'react';

type BlockProps = { 'data-label'?: string; 'data-selected'?: string };

const labelOf = (props: unknown, index: number): string => {
  const label = (props as BlockProps)['data-label'];
  return label ?? `code ${(index + 1).toString()}`;
};

const isSelected = (props: unknown): boolean =>
  (props as BlockProps)['data-selected'] !== undefined;

const TAB_SWITCH = 'code-group-tab-switch';

// false の中では、タブの切り替えを view transition で描かずにすぐ描き替える
export const CodeGroupTransitionContext = createContext(true);

export const CodeGroup: FC<{ children?: ReactNode }> = ({ children }) => {
  // oxlint-disable-next-line react/no-react-children -- MDX が子に並べたコードブロックを、1 つずつタブにする
  const blocks = Children.toArray(children).filter((child) =>
    isValidElement(child),
  );
  const [active, setActive] = useState(() =>
    Math.max(
      blocks.findIndex((block) => isSelected(block.props)),
      0,
    ),
  );
  const animates = use(CodeGroupTransitionContext);
  const id = useId();
  const tabId = (index: number): string => `${id}-tab-${index.toString()}`;
  const panelId = (index: number): string => `${id}-panel-${index.toString()}`;

  const select = (index: number): void => {
    if (!animates) {
      setActive(index);
      return;
    }
    startTransition(() => {
      addTransitionType(TAB_SWITCH);
      setActive(index);
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    const last = blocks.length - 1;
    const destinations: Record<string, number> = {
      ArrowRight: active === last ? 0 : active + 1,
      ArrowLeft: active === 0 ? last : active - 1,
      Home: 0,
      End: last,
    };
    const next = destinations[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const tabs =
      event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
        '[role="tab"]',
      );
    tabs?.[next]?.focus();
    select(next);
  };

  return (
    // ページ遷移やコードのコピーの transition でも、出入りや update は起きる。タブの切り替えに付けた種類のときだけ動かす
    <ViewTransition
      default="none"
      update={{ [TAB_SWITCH]: 'code-group', default: 'none' }}
    >
      <div className="code-annotate-group">
        <div className="code-annotate-group-bar">
          <div
            aria-label="表示するコード"
            className="code-annotate-group-tabs"
            role="tablist"
          >
            {blocks.map((block, index) => (
              <button
                aria-controls={panelId(index)}
                aria-selected={index === active}
                className="code-annotate-group-tab"
                id={tabId(index)}
                key={block.key}
                onClick={() => {
                  select(index);
                }}
                onKeyDown={handleKeyDown}
                role="tab"
                tabIndex={index === active ? 0 : -1}
                type="button"
              >
                {labelOf(block.props, index)}
              </button>
            ))}
          </div>
        </div>
        {blocks.map((block, index) => (
          <div
            aria-labelledby={tabId(index)}
            hidden={index !== active}
            id={panelId(index)}
            key={block.key}
            role="tabpanel"
          >
            {block}
          </div>
        ))}
      </div>
    </ViewTransition>
  );
};
