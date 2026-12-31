import type { ReactNode } from 'react';
import { Fragment } from 'react';

import styles from './render-timeline.module.css';

type Bar = {
  from: number;
  to: number;
  tone: 'parse' | 'load' | 'blank' | 'before' | 'after';
  label?: string;
  outsideLabel?: string;
};

type Lane = {
  name: string;
  bars: readonly Bar[];
};

type ScenarioKey =
  | 'plain'
  | 'slowDeferOrAsync'
  | 'fastDefer'
  | 'fastAsync'
  | 'blocking';

type Scenario = {
  tags: readonly [string, ...string[]];
  note?: string;
  name: string;
  runsAt: number;
  parse: readonly Bar[];
  load: readonly Bar[];
  screen: readonly Bar[];
};

const SCRIPT_RUNS_AT = 1;
const HEAD_PARSED_AT = 0.05;
const PARSE_ENDS_AT = 0.1;
const END = 1.5;

const PARSE_AT_ONCE: readonly Bar[] = [
  { from: 0, to: PARSE_ENDS_AT, tone: 'parse' },
];

const LOAD_UNTIL_SCRIPT_RUNS: readonly Bar[] = [
  { from: 0, to: SCRIPT_RUNS_AT, tone: 'load', label: 'experiment.js' },
];

const FAST_LOAD: readonly Bar[] = [
  {
    from: 0,
    to: HEAD_PARSED_AT,
    tone: 'load',
    outsideLabel: 'experiment.js',
  },
];

const BEFORE_THEN_AFTER: readonly Bar[] = [
  { from: 0, to: PARSE_ENDS_AT, tone: 'blank' },
  {
    from: PARSE_ENDS_AT,
    to: SCRIPT_RUNS_AT,
    tone: 'before',
    label: '書き換え前',
  },
  { from: SCRIPT_RUNS_AT, to: END, tone: 'after', label: '書き換え後' },
];

const SCENARIOS = {
  plain: {
    tags: ['<script>'],
    name: '属性の無いscript',
    runsAt: SCRIPT_RUNS_AT,
    load: LOAD_UNTIL_SCRIPT_RUNS,
    parse: [
      { from: 0, to: HEAD_PARSED_AT, tone: 'parse' },
      {
        from: HEAD_PARSED_AT,
        to: SCRIPT_RUNS_AT,
        tone: 'blank',
        label: '止まる',
      },
      {
        from: SCRIPT_RUNS_AT,
        to: SCRIPT_RUNS_AT + PARSE_ENDS_AT,
        tone: 'parse',
      },
    ],
    screen: [
      {
        from: 0,
        to: SCRIPT_RUNS_AT + PARSE_ENDS_AT,
        tone: 'blank',
        label: '何も表示されない',
      },
      {
        from: SCRIPT_RUNS_AT + PARSE_ENDS_AT,
        to: END,
        tone: 'before',
        label: '元のまま',
      },
    ],
  },
  slowDeferOrAsync: {
    tags: ['<script defer>', '<script async>'],
    note: '読み込みが遅いとき',
    name: '読み込みが遅いときのdeferとasyncのscript',
    runsAt: SCRIPT_RUNS_AT,
    parse: PARSE_AT_ONCE,
    load: LOAD_UNTIL_SCRIPT_RUNS,
    screen: BEFORE_THEN_AFTER,
  },
  fastDefer: {
    tags: ['<script defer>'],
    note: '読み込みが速いとき',
    name: '読み込みが速いときのdeferのscript',
    runsAt: PARSE_ENDS_AT,
    parse: PARSE_AT_ONCE,
    load: FAST_LOAD,
    screen: [
      { from: 0, to: PARSE_ENDS_AT, tone: 'blank' },
      { from: PARSE_ENDS_AT, to: END, tone: 'after', label: '書き換え後' },
    ],
  },
  fastAsync: {
    tags: ['<script async>'],
    note: '読み込みが速いとき',
    name: '読み込みが速いときのasyncのscript',
    runsAt: HEAD_PARSED_AT,
    parse: PARSE_AT_ONCE,
    load: FAST_LOAD,
    screen: [
      { from: 0, to: PARSE_ENDS_AT, tone: 'blank' },
      { from: PARSE_ENDS_AT, to: END, tone: 'before', label: '元のまま' },
    ],
  },
  blocking: {
    tags: ['<script defer blocking="render">'],
    name: 'deferにblocking="render"も付けたscript',
    runsAt: SCRIPT_RUNS_AT,
    parse: PARSE_AT_ONCE,
    load: LOAD_UNTIL_SCRIPT_RUNS,
    screen: [
      { from: 0, to: SCRIPT_RUNS_AT, tone: 'blank', label: '何も表示されない' },
      { from: SCRIPT_RUNS_AT, to: END, tone: 'after', label: '書き換え後' },
    ],
  },
} satisfies Record<ScenarioKey, Scenario>;

const lanesOf = (scenario: Scenario): readonly Lane[] => [
  {
    name: 'HTMLのパース',
    bars: scenario.parse,
  },
  { name: '読み込み', bars: scenario.load },
  { name: '画面', bars: scenario.screen },
];

type Props = {
  scripts: readonly [ScenarioKey, ...ScenarioKey[]];
};

export const RenderTimeline = ({ scripts }: Props): ReactNode => {
  const scenarios: readonly Scenario[] = scripts.map((key) => SCENARIOS[key]);
  const names = scenarios.map((scenario) => scenario.name).join('、');

  return (
    <figure
      aria-label={`${names}で、画面が表示される時刻`}
      className={styles.root}
      style={{ '--end': END }}
    >
      {scenarios.map((scenario) => (
        <div className={styles.scenario} key={scenario.name}>
          <p className={styles.attributes}>
            {scenario.note !== undefined && (
              <span className={styles.note}>{scenario.note}</span>
            )}
            <span className={styles.tags}>
              {scenario.tags.map((tag) => (
                <code className={styles.tag} key={tag}>
                  {tag}
                </code>
              ))}
            </span>
          </p>
          <div className={styles.chart}>
            <span className={styles.marker} style={{ '--at': scenario.runsAt }}>
              scriptが動く
            </span>
            {lanesOf(scenario).map((lane) => (
              <Fragment key={lane.name}>
                <span className={styles.laneName}>{lane.name}</span>
                <span className={styles.track}>
                  {lane.bars.map((bar) => (
                    <Fragment key={bar.from}>
                      <span
                        className={styles.bar}
                        data-tone={bar.tone}
                        style={{ '--from': bar.from, '--to': bar.to }}
                      >
                        {bar.label}
                      </span>
                      {bar.outsideLabel !== undefined && (
                        <span
                          className={styles.outsideLabel}
                          // scriptが動く線をまたぐと文字に線が重なるので、線より右に出す
                          style={{ '--at': Math.max(bar.to, scenario.runsAt) }}
                        >
                          {bar.outsideLabel}
                        </span>
                      )}
                    </Fragment>
                  ))}
                </span>
              </Fragment>
            ))}
            <span
              aria-hidden="true"
              className={styles.guide}
              style={{ '--at': scenario.runsAt }}
            />
            <span className={styles.axis}>
              <span className={styles.tick} style={{ '--at': 0 }}>
                0秒
              </span>
              <span className={styles.tick} style={{ '--at': SCRIPT_RUNS_AT }}>
                1秒
              </span>
            </span>
          </div>
        </div>
      ))}
    </figure>
  );
};
