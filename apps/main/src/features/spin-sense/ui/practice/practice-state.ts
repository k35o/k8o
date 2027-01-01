import { field } from '@k8ordo/field';
import { defineLocalState } from '@k8ordo/state';
import { TECHNIQUES } from '@repo/spin-sense';

import { LEVELS } from './practice';

export const practiceState = defineLocalState('spin-sense', {
  fields: {
    hasSeenTutorial: field.boolean(),
    practice: field.enum([...LEVELS, ...TECHNIQUES], { default: 'easy' }),
    streak: field.integer({ min: 0, default: 0 }),
    solvedCount: field.integer({ min: 0, default: 0 }),
    attempts: field.list(
      field.object({
        technique: field.enum(TECHNIQUES),
        seconds: field.number({ min: 0, default: 0 }),
        missed: field.boolean(),
      }),
    ),
    history: field.list(
      field.object({
        puzzle: field.string(),
        missed: field.boolean(),
        seconds: field.number({ min: 0 }),
      }),
    ),
  },
});
