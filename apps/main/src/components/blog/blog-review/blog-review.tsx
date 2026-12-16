'use client';

import { Alert, Badge, Button, CopyButton, IconButton } from '@k8ordo/ui';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MessageCircleIcon,
} from '@k8ordo/ui/icons';
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { FC, PointerEvent, ReactNode, RefObject } from 'react';
import { createPortal, flushSync } from 'react-dom';

import { changesOf } from '@/features/blog-review/interface/review';
import type {
  Review,
  ReviewTarget,
  ReviewThread,
} from '@/features/blog-review/interface/review';

import { isComposing } from './composition';
import { DraftCard, ThreadCard } from './review-card';
import { createReviewClient, INITIAL_SNAPSHOT } from './review-client';
import { blockOf, blockTargetOf, placeOf, textTargetOf } from './review-target';
import type { ReviewPlace } from './review-target';

import styles from './blog-review.module.css';

const HIGHLIGHT = {
  open: 'blog-review-open',
  answered: 'blog-review-answered',
} satisfies Record<ReviewThread['status'], string>;
const CHANGED_HIGHLIGHT = 'blog-review-changed';
const HOVER_ATTRIBUTE = 'data-review-hover';
const THREAD_ATTRIBUTE = 'data-review-thread';

type Active =
  | {
      kind: 'draft';
      key: string;
      target: ReviewTarget;
      selectedText: string | null;
    }
  | { kind: 'thread'; id: string };

type Placed = { thread: ReviewThread; place: ReviewPlace };

// ヘッダーやドックの重なり順に左右されないよう、浮かせる UI は top layer に出す
const showPopover = (element: HTMLElement | null): (() => void) | undefined => {
  if (element === null) {
    return undefined;
  }
  element.showPopover();
  return () => {
    if (element.matches(':popover-open')) {
      element.hidePopover();
    }
  };
};

const placedThreads = (root: Element, review: Review | null): Placed[] =>
  (review?.threads ?? []).flatMap((thread) => {
    const place = placeOf(root, thread.target, changesOf(thread));
    return place === null ? [] : [{ thread, place }];
  });

const markedRangesOf = ({ thread, place }: Placed): Range[] => [
  ...(place.range === null ? [] : [place.range]),
  ...(thread.status === 'answered' ? place.changed : []),
];

const inDocumentOrder = (a: Placed, b: Placed): number => {
  if (a.place.anchor === b.place.anchor) {
    return 0;
  }
  return a.place.anchor.compareDocumentPosition(b.place.anchor) &
    Node.DOCUMENT_POSITION_FOLLOWING
    ? -1
    : 1;
};

const covers = (range: Range, x: number, y: number): boolean =>
  [...range.getClientRects()].some(
    (rect) =>
      rect.left <= x && x <= rect.right && rect.top <= y && y <= rect.bottom,
  );

const threadIdsIn = (
  review: Review | null,
  status: ReviewThread['status'],
): string[] =>
  (review?.threads ?? []).flatMap((thread) =>
    thread.status === status ? [thread.id] : [],
  );

const useThreadMarks = (
  rootRef: RefObject<HTMLDivElement | null>,
  review: Review | null,
  reviewing: boolean,
): void => {
  useEffect(() => {
    const root = rootRef.current;
    if (root === null || review === null || !reviewing) {
      return undefined;
    }
    let marked: Element[] = [];
    const unmark = (): void => {
      for (const element of marked) {
        element.removeAttribute(THREAD_ATTRIBUTE);
      }
      marked = [];
    };
    const paint = (): void => {
      unmark();
      const placed = placedThreads(root, review).filter(
        ({ place }) => place.found,
      );
      for (const status of ['open', 'answered'] as const) {
        CSS.highlights.set(
          HIGHLIGHT[status],
          new Highlight(
            ...placed.flatMap(({ thread, place }) =>
              thread.status === status && place.range !== null
                ? [place.range]
                : [],
            ),
          ),
        );
      }
      const changed = new Highlight(
        ...placed.flatMap(({ thread, place }) =>
          thread.status === 'answered' ? place.changed : [],
        ),
      );
      // 直したあとの文に元のコメントの範囲が重なったら、直したあとの色を見せる
      changed.priority = 1;
      CSS.highlights.set(CHANGED_HIGHLIGHT, changed);
      marked = placed.flatMap(({ thread, place }) => {
        if (place.range !== null) {
          return [];
        }
        place.anchor.setAttribute(THREAD_ATTRIBUTE, thread.status);
        return [place.anchor];
      });
    };
    paint();
    const observer = new MutationObserver(paint);
    observer.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    return () => {
      observer.disconnect();
      unmark();
      CSS.highlights.delete(HIGHLIGHT.open);
      CSS.highlights.delete(HIGHLIGHT.answered);
      CSS.highlights.delete(CHANGED_HIGHLIGHT);
    };
  }, [rootRef, review, reviewing]);
};

/**
 * 記事の本文を包み、レビューモードで文を選ぶか部品を押すと、そのすぐ下にコメントを残せるレビュワーを重ねる。
 * コメントは dev の口が手元のファイルに残し、Claude Code の /blog-apply-review が読む。dev でだけ描く
 */
export const BlogReview: FC<{ slug: string; children: ReactNode }> = ({
  slug,
  children,
}) => {
  // oxlint-disable-next-line react/hook-use-state -- 初期化時に一度だけ作る安定値で setter は不要
  const [client] = useState(() => createReviewClient(slug));
  const snapshot = useSyncExternalStore(
    client.subscribe,
    client.getSnapshot,
    () => INITIAL_SNAPSHOT,
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const hoveredRef = useRef<Element | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const [reviewing, setReviewing] = useState(false);
  const [active, setActive] = useState<Active | null>(null);
  useThreadMarks(rootRef, snapshot.review, reviewing);

  useEffect(() => {
    if (!reviewing) {
      return undefined;
    }
    const close = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !isComposing(event)) {
        setActive(null);
      }
    };
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('keydown', close);
    };
  }, [reviewing]);

  const hover = (block: Element | null): void => {
    hoveredRef.current?.removeAttribute(HOVER_ATTRIBUTE);
    block?.setAttribute(HOVER_ATTRIBUTE, '');
    hoveredRef.current = block;
  };

  const startDraft = (
    target: ReviewTarget,
    selectedText: string | null,
  ): void => {
    flushSync(() => {
      setActive({
        kind: 'draft',
        key: crypto.randomUUID(),
        target,
        selectedText,
      });
    });
    composerRef.current?.focus();
  };

  const finishReview = (): void => {
    hover(null);
    setActive(null);
    setReviewing(false);
  };

  const hoverBlock = (event: PointerEvent<HTMLDivElement>): void => {
    const root = rootRef.current;
    if (reviewing && root !== null && event.target instanceof Node) {
      hover(blockOf(event.target, root));
    }
  };

  const pick = useEffectEvent((event: MouseEvent): void => {
    const root = rootRef.current;
    const { target } = event;
    if (root === null || !(target instanceof Node)) {
      return;
    }
    const selection = document.getSelection();
    const selected =
      selection !== null && !selection.isCollapsed && selection.rangeCount > 0
        ? selection
        : null;
    // 文を選んで本文の外で離すと、click は押した所と離した所を包む、本文の外の祖先に届く
    if (
      !root.contains(target) &&
      (selected === null || !target.contains(root))
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    // 書きかけのコメントへ本文の文をコピーできるよう、送っていない文があれば選択もカードもそのままにする
    if (
      composerRef.current !== null &&
      composerRef.current.value.trim() !== ''
    ) {
      return;
    }
    if (selected !== null) {
      const textTarget = textTargetOf(selected.getRangeAt(0), root);
      if (textTarget !== null) {
        const selectedText = selected.toString();
        selected.removeAllRanges();
        startDraft(textTarget, selectedText);
      }
      return;
    }
    const block = blockOf(target, root);
    const placed = placedThreads(root, snapshot.review).filter(
      ({ place }) => place.found,
    );
    const hit =
      placed.find((item) =>
        markedRangesOf(item).some((range) =>
          covers(range, event.clientX, event.clientY),
        ),
      ) ??
      placed.find(
        ({ place }) => place.range === null && place.anchor === block,
      );
    if (hit !== undefined) {
      setActive({ kind: 'thread', id: hit.thread.id });
    } else if (block !== null) {
      startDraft(blockTargetOf(block), null);
    }
  });

  useEffect(() => {
    if (!reviewing) {
      return undefined;
    }
    const listener = (event: MouseEvent): void => {
      pick(event);
    };
    document.addEventListener('click', listener, true);
    return () => {
      document.removeEventListener('click', listener, true);
    };
  }, [reviewing]);

  const step = (delta: 1 | -1): void => {
    const root = rootRef.current;
    if (root === null) {
      return;
    }
    const ordered = placedThreads(root, snapshot.review).toSorted(
      inDocumentOrder,
    );
    const current =
      active?.kind === 'thread'
        ? ordered.findIndex(({ thread }) => thread.id === active.id)
        : -1;
    const next = ordered.at(
      current === -1
        ? delta === 1
          ? 0
          : -1
        : (current + delta) % ordered.length,
    );
    if (next === undefined) {
      return;
    }
    setActive({ kind: 'thread', id: next.thread.id });
    const rect = next.place.anchor.getBoundingClientRect();
    window.scrollTo({
      top: rect.top + window.scrollY - window.innerHeight / 3,
      behavior: 'smooth',
    });
  };

  const threads = snapshot.review?.threads ?? [];
  const activeThread =
    active?.kind === 'thread'
      ? threads.find(({ id }) => id === active.id)
      : undefined;
  const openCount = threadIdsIn(snapshot.review, 'open').length;
  const answeredIds = threadIdsIn(snapshot.review, 'answered');
  const loaded = snapshot.review !== null || snapshot.error !== null;

  return (
    <>
      <div
        className={styles.scope}
        data-reviewing={reviewing}
        onPointerLeave={() => {
          hover(null);
        }}
        onPointerOver={hoverBlock}
        ref={rootRef}
      >
        {children}
      </div>
      {/* 記事の中に描くと記事の文字の装飾や縦書きを受け継ぐので body に描く。createPortal はサーバーで描けないので、読み込み終えてから描く */}
      {loaded &&
        createPortal(
          <>
            {reviewing && active?.kind === 'draft' && (
              <DraftCard
                client={client}
                inputRef={composerRef}
                key={active.key}
                onDone={() => {
                  setActive(null);
                }}
                rootRef={rootRef}
                selectedText={active.selectedText}
                target={active.target}
              />
            )}
            {reviewing && activeThread !== undefined && (
              <ThreadCard
                client={client}
                inputRef={composerRef}
                key={activeThread.id}
                onClose={() => {
                  setActive(null);
                }}
                rootRef={rootRef}
                thread={activeThread}
              />
            )}
            <div className={styles.toolbar} popover="manual" ref={showPopover}>
              <div className={styles.toolbarStack}>
                {snapshot.error !== null && (
                  <Alert message={snapshot.error} tone="error" />
                )}
                {reviewing ? (
                  <div className={styles.bar}>
                    <p className={styles.hint}>
                      文を選ぶか、部品を押してコメント
                    </p>
                    {openCount > 0 && (
                      <>
                        <Badge
                          label={`反映待ち ${openCount}`}
                          size="sm"
                          tone="warning"
                        />
                        <CopyButton
                          iconOnly
                          label="反映を頼むコマンドをコピー"
                          size="sm"
                          value={`/blog-apply-review ${slug}`}
                        />
                      </>
                    )}
                    {answeredIds.length > 0 && (
                      <>
                        <Badge
                          label={`反映済み ${answeredIds.length}`}
                          size="sm"
                          tone="success"
                        />
                        <IconButton
                          action={async () => {
                            await client.confirm(answeredIds);
                          }}
                          color="base"
                          label="反映済みをすべて確認済みにする"
                          size="sm"
                        >
                          <CheckIcon size="sm" />
                        </IconButton>
                      </>
                    )}
                    <IconButton
                      color="base"
                      disabled={threads.length === 0}
                      label="前のコメント"
                      onClick={() => {
                        step(-1);
                      }}
                      size="sm"
                    >
                      <ChevronLeftIcon size="sm" />
                    </IconButton>
                    <IconButton
                      color="base"
                      disabled={threads.length === 0}
                      label="次のコメント"
                      onClick={() => {
                        step(1);
                      }}
                      size="sm"
                    >
                      <ChevronRightIcon size="sm" />
                    </IconButton>
                    <Button
                      color="base"
                      onClick={finishReview}
                      size="sm"
                      variant="outline"
                    >
                      終える
                    </Button>
                  </div>
                ) : (
                  <Button
                    color="base"
                    onClick={() => {
                      setReviewing(true);
                    }}
                    startIcon={<MessageCircleIcon size="sm" />}
                    variant="outline"
                  >
                    レビュー
                    {openCount > 0 && (
                      <Badge
                        label={`反映待ち ${openCount}`}
                        size="sm"
                        tone="warning"
                      />
                    )}
                    {answeredIds.length > 0 && (
                      <Badge
                        label={`反映済み ${answeredIds.length}`}
                        size="sm"
                        tone="success"
                      />
                    )}
                  </Button>
                )}
              </div>
            </div>
          </>,
          document.body,
        )}
    </>
  );
};
