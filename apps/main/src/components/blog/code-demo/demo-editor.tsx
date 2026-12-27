'use client';

import { useColorScheme } from '@k8ordo/color-scheme';
import { Button, CopyButton } from '@k8ordo/ui';
import { CodeEditor } from '@repo/code-editor';
import type { CodeLine } from '@repo/code-editor';
import { LiveDemo } from '@repo/demo-sandbox/live-demo';
import type { LiveDemoEvent } from '@repo/demo-sandbox/live-demo';
import { prepareRun } from '@repo/demo-sandbox/run';
import type { DemoSource } from '@repo/demo-sandbox/source';
import { useEffect, useEffectEvent, useState } from 'react';
import type { FC, ReactNode } from 'react';

import { CodeGroup } from '@/components/site/code-block/code-group';
import { cn } from '@/shared/class-name/cn';

import { ResultToolbar } from './demo-result';
import { describeProblem } from './describe-live-demo';
import { isWritten } from './is-written';

import '@repo/code-editor/styles.css';
import viewStyles from './code-demo-view.module.css';
import styles from './demo-editor.module.css';

const SETTLE_MS = 500;

const LANGS = ['html', 'css', 'js'] as const;

// 記事に描いてあるコードの、色の付いた行と、data-annotated・data-selected の値
export type PaintedCode = {
  lines: readonly CodeLine[];
  annotated: string | undefined;
  selected: string | undefined;
};

type Problem = {
  // 止めた読み込みの行き先。ほかの知らせと、行き先の分からないものは空
  resource: string;
  // 届いたときの css
  css: string;
};

export type DemoEditorProps = {
  name: string;
  allow?: string | undefined;
  demoDocument: string;
  // 記事に書いたコード
  original: DemoSource;
  // 欄の中の字。広げた画面を閉じても残るように、外で持つ
  draft: DemoSource;
  onDraftChange: (draft: DemoSource) => void;
  painted: ReadonlyMap<string | undefined, PaintedCode>;
  icons: Record<'replay' | 'reset', ReactNode>;
};

export const DemoEditor: FC<DemoEditorProps> = ({
  name,
  allow,
  demoDocument,
  original,
  draft,
  onDraftChange,
  painted,
  icons,
}) => {
  const [{ scheme }] = useColorScheme();
  const [run, setRun] = useState(() => prepareRun(demoDocument, draft));
  // 画面に出す文ごとに持つ
  const [problems, setProblems] = useState<ReadonlyMap<string, Problem>>(
    () => new Map(),
  );

  const start = (source: DemoSource): void => {
    setProblems(new Map());
    setRun(prepareRun(demoDocument, source));
  };

  // css は例を読み直さずに差し替わるので、前の css のときに届いて、もう書いていない読み込みの知らせだけを落とす
  const dropStale = (all: ReadonlyMap<string, Problem>): Map<string, Problem> =>
    new Map(
      [...all].filter(
        ([, { resource, css }]) =>
          resource === '' || css === draft.css || isWritten(resource, draft),
      ),
    );

  const settle = useEffectEvent((): void => {
    if (run.html === draft.html) setProblems(dropStale);
    else start(draft);
  });
  // html は例を最初から動かし直すので、打ち終えるまで待つ。css から消えた読み込みの知らせも、打つたびに落とすと
  // 次の知らせが届くまで一覧が縮み、結果の枠の高さが揺れるので、次が届くか、打ち終えるまで残す
  useEffect(() => {
    const timer = setTimeout(() => {
      settle();
    }, SETTLE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [draft.html, draft.css]);

  const handle = (event: LiveDemoEvent): void => {
    const resource =
      event.type === 'blocked' && event.kind === 'resource' ? event.what : '';
    setProblems((all) =>
      dropStale(all).set(describeProblem(event), { resource, css: draft.css }),
    );
  };

  // 記事に描いた順に並べ、記事に無い言語は後ろに足す
  const order = [...painted.keys(), ...LANGS];
  const langs = LANGS.filter(
    (lang) => lang !== 'js' || original.js !== '',
  ).toSorted((a, b) => order.indexOf(a) - order.indexOf(b));

  return (
    <div className={cn(viewStyles.detail, styles.panes)}>
      <div
        className={cn(
          'code-annotate-demo-code code-annotate-detail',
          viewStyles.detailCode,
          styles.scroller,
        )}
      >
        <CodeGroup>
          {langs.map((lang) => {
            const code = painted.get(lang);
            return (
              <div
                className={cn('code-annotate-block', styles.block)}
                data-annotated={code?.annotated}
                data-label={lang}
                data-selected={code?.selected}
                key={lang}
              >
                <div className={styles.tools}>
                  <CopyButton
                    iconOnly
                    label="コードをコピー"
                    size="sm"
                    value={draft[lang]}
                  />
                </div>
                <div className="shiki">
                  <div className={styles.editor}>
                    <CodeEditor
                      code={draft[lang]}
                      isReadOnly={lang === 'js'}
                      label={`${lang} のコード`}
                      onChange={(text) => {
                        onDraftChange({ ...draft, [lang]: text });
                      }}
                      original={code?.lines ?? []}
                      placeholder={`ここに ${lang} を書けます`}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </CodeGroup>
      </div>
      <div className={cn(viewStyles.detailResult, styles.result)}>
        <ResultToolbar
          actions={
            // 押したボタンを disabled にするとフォーカスが落ちるので、aria-disabled で押せなくする
            <Button
              aria-disabled={LANGS.every(
                (lang) => draft[lang] === original[lang],
              )}
              color="base"
              onClick={() => {
                onDraftChange(original);
                start(original);
              }}
              size="sm"
              startIcon={icons.reset}
              variant="skeleton"
            >
              元のコードに戻す
            </Button>
          }
          onReplay={() => {
            start(draft);
          }}
          replayIcon={icons.replay}
        />
        <LiveDemo
          className={styles.stage}
          colorScheme={scheme}
          css={draft.css}
          onEvent={handle}
          permissions={allow}
          run={run}
          title={`${name} の結果`}
        />
        {/* 読み上げは、先に置いてあった領域の中身が変わったときに起きる */}
        <div
          aria-label="書き換えたコードのエラー"
          className={styles.log}
          role="log"
        >
          {problems.size > 0 && (
            <ul className={styles.problems}>
              {[...problems.keys()].map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
