import { resolvePropValue } from '@json-render/core';
import { describe, expect, it } from 'vitest';

import { invalidConditions } from './first-render-props';

const BROKEN = { $cond: 'yes', $then: '新着', $else: '既読' };

const CONTEXT = { stateModel: { label: '新着' } };

const EVALUATED = [
  { position: 'prop の値そのもの', value: BROKEN },
  {
    position: '$then の中',
    value: { $cond: true, $then: BROKEN, $else: '既読' },
  },
  {
    position: '$else の中',
    value: { $cond: false, $then: '新着', $else: BROKEN },
  },
  { position: '配列の中', value: ['新着', BROKEN] },
  { position: '式でないオブジェクトの中', value: { label: BROKEN } },
];

const NOT_EVALUATED = [
  {
    position: '$state と同じオブジェクトの中',
    value: { $state: '/label', extra: BROKEN },
  },
  {
    position: '$item と同じオブジェクトの中',
    value: { $item: 'name', extra: BROKEN },
  },
  {
    position: '$bindState と同じオブジェクトの中',
    value: { $bindState: '/label', extra: BROKEN },
  },
  {
    position: '関数を登録していない $computed の args の中',
    value: { $computed: 'format', args: { value: BROKEN } },
  },
  {
    position: '$template と同じオブジェクトの中',
    value: { $template: '新着', extra: BROKEN },
  },
];

describe('invalidConditions', () => {
  describe('正常系', () => {
    it.each(EVALUATED)(
      'json-render が評価する位置（$position）の、形の壊れた条件を返す',
      ({ value }) => {
        expect(invalidConditions(value)).toStrictEqual(['yes']);
      },
    );

    it.each(NOT_EVALUATED)(
      'json-render が評価しない位置（$position）の条件は返さない',
      ({ value }) => {
        expect(invalidConditions(value)).toStrictEqual([]);
      },
    );

    // 式の判定は json-render の resolvePropValue と同じ順に書いている。json-render を上げて判定が変わったら、ここで気づく
    describe('json-render との突き合わせ', () => {
      it.each(EVALUATED)(
        '$position の壊れた条件は、json-render が解くと投げる',
        ({ value }) => {
          expect(() => resolvePropValue(value, CONTEXT)).toThrow(TypeError);
        },
      );

      it.each(NOT_EVALUATED)(
        '$position の条件は、json-render が解いても評価されない',
        ({ value }) => {
          expect(() => resolvePropValue(value, CONTEXT)).not.toThrow();
        },
      );
    });
  });
});
