import type { FC } from 'react';

import { ArrowMark } from '../arrow-mark/arrow-mark';
import { RelationMark } from '../relation-mark/relation-mark';
import type { Figure } from '../technique-guide/technique-guide';

import styles from './technique-figure.module.css';

/** 列の一部を抜き出した図。同じことを文でも書くので、読み上げには出さない */
export const TechniqueFigure: FC<{
  figures: readonly Figure[];
  direction?: 'row' | 'column';
}> = ({ figures, direction = 'row' }) => (
  <span aria-hidden="true" className={styles.root}>
    {[...figures.entries()].map(([figureIndex, { cells, relations }]) => (
      <span
        key={figureIndex}
        className={styles.line}
        data-direction={direction}
      >
        {[...cells.entries()].map(([index, { arrow, mark, isTried }]) => {
          const relation = relations[index] ?? null;
          return (
            <span
              key={index}
              className={styles.cell}
              data-mark={mark}
              data-tried={isTried}
            >
              {arrow !== null && <ArrowMark arrow={arrow} />}
              {relation !== null && (
                <span className={styles.sign}>
                  <RelationMark relation={relation} />
                </span>
              )}
            </span>
          );
        })}
      </span>
    ))}
  </span>
);
