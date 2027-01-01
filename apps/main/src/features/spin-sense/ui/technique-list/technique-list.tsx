import { Badge } from '@k8ordo/ui';
import { TECHNIQUES } from '@repo/spin-sense';
import type { Technique } from '@repo/spin-sense';
import type { FC, ReactNode } from 'react';

import { statsOf, weakestTechnique } from '../practice/practice';
import type { Attempt } from '../practice/practice';
import { TechniqueFigure } from '../technique-figure/technique-figure';
import { TECHNIQUE_GUIDES } from '../technique-guide/technique-guide';

import styles from './technique-list.module.css';

export type Practice = Technique | 'auto';

const Choice: FC<{
  isSelected: boolean;
  onSelect: () => void;
  children: ReactNode;
}> = ({ isSelected, onSelect, children }) => (
  <li>
    <button
      aria-pressed={isSelected}
      className={styles.choice}
      onClick={onSelect}
      type="button"
    >
      {children}
    </button>
  </li>
);

/** 練習する考え方を選ぶ一覧。考え方ごとの図と説明と成績を並べる */
export const TechniqueList: FC<{
  selected: Practice;
  attempts: readonly Attempt[];
  onSelect: (practice: Practice) => void;
}> = ({ selected, attempts, onSelect }) => {
  const weakest = weakestTechnique(attempts);

  return (
    <ul className={styles.root}>
      <Choice
        isSelected={selected === 'auto'}
        onSelect={() => {
          onSelect('auto');
        }}
      >
        <span className={styles.name}>おまかせ</span>
        <span className={styles.text}>
          やさしい考え方から順に出題します。苦手なものは多めに出ます。
        </span>
      </Choice>
      {TECHNIQUES.map((technique) => {
        const { name, text, figures } = TECHNIQUE_GUIDES[technique];
        const stats = statsOf(attempts, technique);
        return (
          <Choice
            key={technique}
            isSelected={selected === technique}
            onSelect={() => {
              onSelect(technique);
            }}
          >
            <span className={styles.name}>{name}</span>
            <TechniqueFigure figures={figures} />
            <span className={styles.text}>{text}</span>
            {stats !== null && (
              <span className={styles.stats}>
                <span>平均{stats.averageSeconds.toFixed(1)}秒</span>
                <span>正解率{Math.round((1 - stats.missRate) * 100)}%</span>
                {technique === weakest && (
                  <Badge label="苦手" size="sm" tone="warning" />
                )}
              </span>
            )}
          </Choice>
        );
      })}
    </ul>
  );
};
