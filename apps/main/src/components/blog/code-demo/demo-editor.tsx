'use client';

import { useColorScheme } from '@k8ordo/color-scheme';
import { useAppState } from '@k8ordo/state';
import { Button, CopyButton } from '@k8ordo/ui';
import { CodeEditor } from '@repo/code-editor';
import type { CodeLine } from '@repo/code-editor';
import { LiveDemo } from '@repo/demo-sandbox/live-demo';
import type { LiveDemoEvent } from '@repo/demo-sandbox/live-demo';
import { prepareRun } from '@repo/demo-sandbox/run';
import type { Run } from '@repo/demo-sandbox/run';
import type { DemoSource } from '@repo/demo-sandbox/source';
import { useEffect, useEffectEvent, useState } from 'react';
import type { FC, ReactNode } from 'react';

import { CodeGroup } from '@/components/site/code-block/code-group';
import { cn } from '@/shared/class-name/cn';

import { ResultToolbar } from './demo-result';
import {
  describeProblem,
  describeUnreadable,
  FAILURE_TEXT,
} from './describe-live-demo';
import { findUrls } from './find-urls';
import { runnerState } from './runner-state';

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
  runnerUrl: string;
  icons: Record<'replay' | 'reset' | 'run', ReactNode>;
};

export const DemoEditor: FC<DemoEditorProps> = ({
  name,
  allow,
  demoDocument,
  original,
  draft,
  onDraftChange,
  painted,
  runnerUrl,
  icons,
}) => {
  const [{ scheme }] = useColorScheme();
  const [{ isResting }, updateRunner] = useAppState(runnerState);
  // 書き換えた js は、押すまで動かさない。広げ直したときも、記事の js から始める
  const [run, setRun] = useState(() =>
    prepareRun(demoDocument, { ...draft, js: original.js }),
  );
  // 画面に出す文ごとに、止めたものの行き先を持つ。エラーでは空
  const [problems, setProblems] = useState<ReadonlyMap<string, string>>(
    () => new Map(),
  );
  // run を作ってから css に書いた URL。消したものも持つ
  const [cssUrls, setCssUrls] = useState<ReadonlySet<string>>(() =>
    findUrls(draft.css),
  );
  // 書き換えた js が動いていない理由
  const [notice, setNotice] = useState(
    draft.js === original.js
      ? ''
      : '今の結果は、書き換えた JS を使っていません。js の欄の「実行」を押すと動かします。',
  );
  // 権限を渡す例の js は、書き換えて動かすと権限を失い、例が成り立たない
  const canRun = allow === undefined;

  const start = (source: DemoSource): void => {
    setProblems(new Map());
    setCssUrls(findUrls(source.css));
    setRun(prepareRun(demoDocument, source));
  };

  const execute = (): void => {
    if (isResting) return;
    setNotice('');
    start(draft);
  };

  // css は例を読み直さずに差し替わるので、css から消した行き先の知らせだけを落とす。ほかの知らせは、落とすと届き直さない
  const dropStale = (all: ReadonlyMap<string, string>): Map<string, string> => {
    const written = findUrls(run.html, draft.css, run.js);
    return new Map(
      [...all].filter(([, what]) => !cssUrls.has(what) || written.has(what)),
    );
  };

  const settle = useEffectEvent((): void => {
    if (run.html === draft.html) setProblems(dropStale);
    else start({ ...draft, js: run.js });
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

  const handle = (event: LiveDemoEvent, shown: Run | undefined): void => {
    if (event.type === 'failed') {
      setNotice(FAILURE_TEXT[event.reason]);
      start({ ...draft, js: original.js });
      updateRunner({ isResting: true });
      setTimeout(() => {
        updateRunner({ isResting: false });
      }, event.retryAfterMs);
      return;
    }
    if (event.type === 'unreadable') {
      // 見えている run にそのまま戻す。作り直すと、例が最初から動き直す
      if (shown?.html === draft.html) setRun(shown);
      else start({ ...draft, js: shown?.js ?? original.js });
      setNotice(describeUnreadable(event));
      return;
    }
    const text = describeProblem(event, run.js === draft.js);
    const what = event.type === 'blocked' ? event.what : '';
    setProblems((all) => dropStale(new Map(all).set(text, what)));
  };

  // 記事に描いた順に並べ、記事に無い言語は後ろに足す
  const order = [...painted.keys(), ...LANGS];
  const langs = LANGS.toSorted((a, b) => order.indexOf(a) - order.indexOf(b));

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
            const isReadOnly = lang === 'js' && !canRun;
            return (
              <div
                className={cn('code-annotate-block', styles.block)}
                data-annotated={code?.annotated}
                data-label={lang}
                data-selected={code?.selected}
                key={lang}
              >
                <div className={styles.tools}>
                  {lang === 'js' && canRun && (
                    <Button
                      aria-disabled={isResting}
                      color="primary"
                      onClick={execute}
                      size="sm"
                      startIcon={icons.run}
                    >
                      実行
                      <span className={styles.shortcut}>
                        （⌘/Ctrl + Enter）
                      </span>
                    </Button>
                  )}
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
                      isReadOnly={isReadOnly}
                      label={`${lang} のコード`}
                      onChange={(text) => {
                        if (lang === 'css') {
                          setCssUrls((all) => all.union(findUrls(text)));
                        }
                        if (
                          lang === 'js' &&
                          (text === original.js || text === run.js)
                        ) {
                          setNotice('');
                        }
                        onDraftChange({ ...draft, [lang]: text });
                      }}
                      onSubmit={execute}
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
              aria-disabled={
                run.js === original.js &&
                LANGS.every((lang) => draft[lang] === original[lang])
              }
              color="base"
              onClick={() => {
                onDraftChange(original);
                setNotice('');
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
            start({ ...draft, js: run.js });
          }}
          replayIcon={icons.replay}
        />
        {/* 読み上げは、先に置いてあった領域の中身が変わったときに起きる。1つにまとめると、待ちが終わったときに、
            上の案内がもう一度読まれる */}
        <div role="status">
          {notice !== '' && <p className={styles.notice}>{notice}</p>}
        </div>
        <div role="status">
          {isResting && canRun && (
            <p className={styles.notice}>10秒ほど待つと、また実行できます。</p>
          )}
        </div>
        <LiveDemo
          className={styles.stage}
          colorScheme={scheme}
          css={draft.css}
          onEvent={handle}
          permissions={allow}
          run={run}
          runnerUrl={runnerUrl}
          title={`${name} の結果`}
        />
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
