import type { FC } from 'react';

import { isLevel, LEVELS } from '../practice/practice';
import type { Level, Practice } from '../practice/practice';

import styles from './level-picker.module.css';

const LEVEL_GUIDES = {
  easy: {
    name: 'やさしい',
    text: '「2つ並び」「サンドイッチ」「= と ×」から出題します。',
  },
  normal: { name: 'ふつう', text: '6つの考え方すべてから出題します。' },
  hard: {
    name: 'むずかしい',
    text: '「残りが3つ続く」「空きマスの = と ×」から出題します。',
  },
} as const satisfies Record<Level, { name: string; text: string }>;

/** 難易度を選ぶ。考え方を1つ選んで練習しているあいだは、どれも選ばれていない */
export const LevelPicker: FC<{
  selected: Practice;
  onSelect: (level: Level) => void;
}> = ({ selected, onSelect }) => (
  <div className={styles.root}>
    <div aria-label="難易度" className={styles.levels} role="group">
      {LEVELS.map((level) => (
        <button
          key={level}
          aria-pressed={selected === level}
          className={styles.level}
          onClick={() => {
            onSelect(level);
          }}
          type="button"
        >
          {LEVEL_GUIDES[level].name}
        </button>
      ))}
    </div>
    <p className={styles.text}>
      {isLevel(selected)
        ? LEVEL_GUIDES[selected].text
        : '下で選んだ考え方だけを練習しています。'}
    </p>
  </div>
);
