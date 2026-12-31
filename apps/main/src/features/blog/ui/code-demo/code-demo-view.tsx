'use client';

import { Button, Dialog, IconButton } from '@k8ordo/ui';
import { readLines } from '@repo/code-highlight/lines';
import { readDemoSource } from '@repo/demo-sandbox/source';
import type { DemoSource } from '@repo/demo-sandbox/source';
import { useRef, useState } from 'react';
import type { FC, ReactNode } from 'react';

import { CodeGroupTransitionContext } from '@/components/site/code-block/code-group';
import { cn } from '@/shared/class-name/cn';

import type { DemoEditorProps, PaintedCode } from './demo-editor';
import { DemoResult } from './demo-result';

import styles from './code-demo-view.module.css';

type Props = {
  name: string;
  src: string;
  // コードブロックのメタの allow に書いた、例に渡す権限
  allow?: string | undefined;
  runnerUrl: string;
  icons: Record<'close' | 'expand' | 'replay', ReactNode>;
  children?: ReactNode;
};

type Editor = Pick<DemoEditorProps, 'original' | 'painted'> & {
  DemoEditor: FC<DemoEditorProps>;
};

const readPaintedCode = (
  root: HTMLElement | null,
): ReadonlyMap<string | undefined, PaintedCode> =>
  new Map(
    Array.from(
      root?.querySelectorAll<HTMLElement>('.code-annotate-block') ?? [],
      (block) => [
        block.querySelector('pre')?.dataset['lang'],
        {
          lines: readLines(block),
          annotated: block.dataset['annotated'],
          selected: block.dataset['selected'],
        },
      ],
    ),
  );

// 部品の中に import() があると、React Compiler が部品ごと最適化をやめる
const importEditor = async (): Promise<FC<DemoEditorProps>> => {
  const { DemoEditor } = await import('./demo-editor');
  return DemoEditor;
};

const fetchText = async (src: string): Promise<string> => {
  const response = await fetch(src);
  if (!response.ok) {
    throw new Error(`${src} を読めなかった: ${response.status}`);
  }
  return response.text();
};

export const CodeDemoView: FC<Props> = ({
  name,
  src,
  allow,
  runnerUrl,
  icons,
  children,
}) => {
  const codeRef = useRef<HTMLDivElement>(null);
  const loading = useRef<Promise<string>>(undefined);
  const [demoDocument, setDemoDocument] = useState<string>();
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [editor, setEditor] = useState<Editor>();
  // 書き換える欄を出せないときの案内
  const [notice, setNotice] = useState<string>();
  const [draft, setDraft] = useState<DemoSource>();

  const loadDocument = async (): Promise<string> => {
    const request =
      loading.current ??
      fetchText(src).finally(() => {
        loading.current = undefined;
      });
    loading.current = request;
    const text = await request;
    setDemoDocument(text);
    return text;
  };

  // 例の文書は、結果の欄が画面に近づいてから読む
  const observeResult = (result: HTMLDivElement): (() => void) | undefined => {
    if (demoDocument !== undefined) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
        observer.disconnect();
        void loadDocument();
      },
      { rootMargin: '100%' },
    );
    observer.observe(result);
    return () => {
      observer.disconnect();
    };
  };

  // 読めなかった例は、やり直すときに読み直す
  const reloadIfMissing = (): void => {
    if (demoDocument === undefined) void loadDocument();
  };

  // 書き換える欄は、広げたときに初めて読む。読めるまでと、読めなかったとき（公開し直したあとの古いタブなど）は、
  // 読むだけの画面のまま。tsx の例は束ねた JS で動いているので、書き換えの対象にしない。権限を渡す例も、書き換えた
  // コードには権限を渡さない（live-demo.tsx）ので、対象にしない
  const loadEditor = async (): Promise<void> => {
    if (editor !== undefined) return;
    const painted = readPaintedCode(codeRef.current);
    if (allow !== undefined || painted.has('tsx')) {
      setNotice('この例のコードは書き換えられません。');
      return;
    }
    try {
      const [DemoEditor, text] = await Promise.all([
        importEditor(),
        demoDocument ?? loadDocument(),
      ]);
      const { scriptUrl, ...source } = readDemoSource(text);
      const js = scriptUrl === undefined ? '' : await fetchText(scriptUrl);
      setEditor({ DemoEditor, painted, original: { ...source, js } });
    } catch {
      setNotice('ページを読み直すと、コードを書き換えて試せます。');
    }
  };

  const closeDetail = (): void => {
    setIsDetailOpen(false);
  };

  return (
    // コードのすぐ下に結果があるので、タブの切り替えを view transition で描くと、コードの高さが変わる
    // 間に新旧の結果の欄が重なって透ける。モーダルではコードの画像が欄からはみ出して重なる
    <CodeGroupTransitionContext value={false}>
      <div className={styles.root}>
        <div className={cn('writing-h', styles.frame)}>
          <div className="code-annotate-demo-code" ref={codeRef}>
            {children}
          </div>
          <DemoResult
            actions={
              <Button
                color="base"
                onClick={() => {
                  setIsDetailOpen(true);
                  void loadEditor();
                }}
                size="sm"
                startIcon={icons.expand}
                variant="skeleton"
              >
                広げて試す
              </Button>
            }
            allow={allow}
            demoDocument={demoDocument}
            name={name}
            onReplay={reloadIfMissing}
            ref={observeResult}
            replayIcon={icons.replay}
          />
          <Dialog
            isOpen={isDetailOpen}
            label="動く例を広げて試す"
            onChange={(open) => {
              if (!open) closeDetail();
            }}
            side="bottom"
          >
            <div className={styles.detailBar}>
              {editor !== undefined && (
                <p className={styles.hint}>
                  コードを書き換えて試せます。
                  <span className={styles.hintDetail}>
                    書き換えは、このページを開いているあいだだけ残ります。
                  </span>
                </p>
              )}
              {editor === undefined && notice !== undefined && (
                <p className={styles.hint}>{notice}</p>
              )}
              <IconButton label="閉じる" onClick={closeDetail} size="sm">
                {icons.close}
              </IconButton>
            </div>
            {isDetailOpen &&
              (editor === undefined || demoDocument === undefined ? (
                <div className={styles.detail}>
                  <div
                    className={cn(
                      'code-annotate-demo-code code-annotate-detail',
                      styles.detailCode,
                    )}
                  >
                    {children}
                  </div>
                  <div className={styles.detailResult}>
                    <DemoResult
                      allow={allow}
                      demoDocument={demoDocument}
                      name={name}
                      onReplay={reloadIfMissing}
                      replayIcon={icons.replay}
                    />
                  </div>
                </div>
              ) : (
                <editor.DemoEditor
                  demoDocument={demoDocument}
                  draft={draft ?? editor.original}
                  name={name}
                  onDraftChange={setDraft}
                  original={editor.original}
                  painted={editor.painted}
                  runnerUrl={runnerUrl}
                />
              ))}
          </Dialog>
        </div>
      </div>
    </CodeGroupTransitionContext>
  );
};
