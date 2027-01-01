'use client';

import { relationBetween, SIZE } from '@repo/spin-sense';
import type { Arrow, Sign } from '@repo/spin-sense';
import { useRef, useState } from 'react';
import type { FC, KeyboardEvent, Ref } from 'react';

import { range } from '@/shared/array/range';

import { ArrowMark } from '../arrow-mark/arrow-mark';
import { RelationMark } from '../relation-mark/relation-mark';

import styles from './board.module.css';

export type CellView = {
  arrow: Arrow | null;
  tone: 'blank' | 'given' | 'highlight' | 'broken';
  isRinged?: boolean;
  /** 判定を待っているあいだ、残り時間の線を出す */
  isWaiting?: boolean;
  /** 矢印が変わったときの動き。無ければ動かさずに描く */
  turn?: 'appear' | 'flip' | undefined;
  isDisabled?: boolean;
};

const ARROW_NAME = {
  up: '上向き',
  down: '下向き',
} as const satisfies Record<Arrow, string>;

const RELATION_NAME = { same: '同じ', opposite: '逆' } as const;

const NEIGHBORS = [
  { name: '右', offset: 1 },
  { name: '下', offset: SIZE },
  { name: '左', offset: -1 },
  { name: '上', offset: -SIZE },
] as const;

const rowOf = (cell: number): number => Math.floor(cell / SIZE);
const columnOf = (cell: number): number => cell % SIZE;

const labelOf = (
  cell: number,
  arrow: Arrow | null,
  signs: readonly Sign[],
): string => {
  const neighbors = NEIGHBORS.flatMap(({ name, offset }) => {
    const other = cell + offset;
    const relation = relationBetween(
      signs,
      Math.min(cell, other),
      Math.max(cell, other),
    );
    return relation === null ? [] : [`${name}と${RELATION_NAME[relation]}`];
  });
  return [
    `${rowOf(cell) + 1}行${columnOf(cell) + 1}列`,
    arrow === null ? '空き' : ARROW_NAME[arrow],
    ...neighbors,
  ].join('、');
};

/** 矢印キーで移る先。端では null を返し、ページのスクロールに任せる */
const moveFrom = (cell: number, key: string): number | null => {
  switch (key) {
    case 'ArrowUp':
      return rowOf(cell) > 0 ? cell - SIZE : null;
    case 'ArrowDown':
      return rowOf(cell) < SIZE - 1 ? cell + SIZE : null;
    case 'ArrowLeft':
      return columnOf(cell) > 0 ? cell - 1 : null;
    case 'ArrowRight':
      return columnOf(cell) < SIZE - 1 ? cell + 1 : null;
    default:
      return null;
  }
};

const ARROW_KEYS = new Map<string, Arrow>([
  ['1', 'up'],
  ['2', 'down'],
]);

export const Board: FC<{
  label: string;
  cells: readonly CellView[];
  signs: readonly Sign[];
  /** Tab で最初に入るマス */
  initialCell?: number;
  /** 見るだけの盤面では渡さない */
  onPress?: (cell: number) => void;
  /** 1 と 2 のキーで、向きを直に選んだとき */
  onChoose?: (cell: number, arrow: Arrow) => void;
  ref?: Ref<HTMLDivElement>;
}> = ({ label, cells, signs, initialCell = 0, onPress, onChoose, ref }) => {
  const [activeCell, setActiveCell] = useState(initialCell);
  const buttons = useRef(new Map<number, HTMLButtonElement>());

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    cell: number,
  ): void => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const arrow = ARROW_KEYS.get(event.key);
    if (arrow !== undefined) {
      onChoose?.(cell, arrow);
      return;
    }
    const next = moveFrom(cell, event.key);
    if (next === null || cells[next]?.isDisabled === true) return;
    event.preventDefault();
    setActiveCell(next);
    buttons.current.get(next)?.focus();
  };

  return (
    <div aria-label={label} className={styles.root} ref={ref} role="grid">
      {range(0, SIZE).map((row) => (
        <div key={row} className={styles.row} role="row">
          {range(0, SIZE).map((column) => {
            const cell = row * SIZE + column;
            const view = cells[cell];
            if (view === undefined) return null;
            return (
              <div
                key={column}
                className={styles.cell}
                role="gridcell"
                style={{ gridArea: `${row + 1} / ${column + 1}` }}
              >
                <button
                  aria-label={labelOf(cell, view.arrow, signs)}
                  className={styles.button}
                  data-ringed={view.isRinged}
                  data-tone={view.tone}
                  disabled={view.isDisabled}
                  onClick={() => {
                    setActiveCell(cell);
                    onPress?.(cell);
                  }}
                  onKeyDown={(event) => {
                    handleKeyDown(event, cell);
                  }}
                  ref={(element) => {
                    if (element === null) return undefined;
                    const map = buttons.current;
                    map.set(cell, element);
                    return () => {
                      map.delete(cell);
                    };
                  }}
                  tabIndex={cell === activeCell ? 0 : -1}
                  type="button"
                >
                  {view.arrow !== null && (
                    <span
                      // 矢印が変わるたびに作り直し、@starting-style から動かす
                      key={view.arrow}
                      className={styles.arrow}
                      data-turn={view.turn}
                    >
                      <ArrowMark arrow={view.arrow} />
                    </span>
                  )}
                  {view.isWaiting === true && (
                    <span
                      key={`wait-${view.arrow ?? 'none'}`}
                      className={styles.wait}
                      data-arrow={view.arrow}
                    />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      ))}
      {signs.map(({ first, second, relation }) => {
        const isVertical = second - first === SIZE;
        return (
          <span
            key={`${first}-${second}`}
            aria-hidden="true"
            className={styles.sign}
            style={{
              gridRow: `${rowOf(first) + 1} / span ${isVertical ? 2 : 1}`,
              gridColumn: `${columnOf(first) + 1} / span ${isVertical ? 1 : 2}`,
            }}
          >
            <RelationMark relation={relation} />
          </span>
        );
      })}
    </div>
  );
};
