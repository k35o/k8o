'use client';

import { Badge, Button, IconButton, Textarea } from '@k8ordo/ui';
import { CheckIcon, TrashIcon, XIcon } from '@k8ordo/ui/icons';
import { useLayoutEffect, useRef } from 'react';
import type {
  ClipboardEvent,
  FC,
  KeyboardEvent,
  ReactNode,
  Ref,
  RefObject,
} from 'react';

import { changesOf } from '@/features/blog-review/interface/review';
import type {
  ReviewChange,
  ReviewTarget,
  ReviewThread,
} from '@/features/blog-review/interface/review';

import { isComposing } from './composition';
import type { ReviewClient } from './review-client';
import { placeOf } from './review-target';
import { wordDiffOf } from './word-diff';
import type { DiffPart } from './word-diff';

import styles from './review-card.module.css';

const FOCUS_HIGHLIGHT = 'blog-review-focus';
const ACTIVE_ATTRIBUTE = 'data-review-active';
const LOST_ATTRIBUTE = 'data-lost';
const GAP_PX = 8;
const EDGE_PX = 16;
const MIN_WIDTH_PX = 320;
const NO_CHANGES: readonly ReviewChange[] = [];

const AUTHOR_LABEL = {
  owner: 'あなた',
  claude: 'Claude',
} satisfies Record<ReviewThread['messages'][number]['author'], string>;

type Side = 'bottom' | 'left';

type Anchored = {
  element: HTMLElement;
  side: Side;
  margin: string;
  baseMargin: number;
};

// 記事の中に要素を差し込むと、記事の CSS が当たり、React が持つ DOM も崩れる。
// そこでカードは top layer に重ねて置き、本文の流れで対象のあと（縦書きでは左）の余白をカードの大きさだけ広げて場所を空ける
const useAnchoredCard = (
  cardRef: RefObject<HTMLElement | null>,
  rootRef: RefObject<Element | null>,
  target: ReviewTarget,
  changes: readonly ReviewChange[],
): void => {
  useLayoutEffect(() => {
    const root = rootRef.current;
    const card = cardRef.current;
    if (root === null || card === null) {
      return undefined;
    }
    card.showPopover();
    let anchored: Anchored | null = null;
    let frame = 0;

    const release = (): void => {
      if (anchored !== null) {
        anchored.element.style.setProperty(
          `margin-${anchored.side}`,
          anchored.margin,
        );
        anchored.element.removeAttribute(ACTIVE_ATTRIBUTE);
        anchored = null;
      }
      CSS.highlights.delete(FOCUS_HIGHLIGHT);
    };

    const update = (): void => {
      const place = placeOf(root, target, changes);
      if (place === null || !(place.anchor instanceof HTMLElement)) {
        release();
        return;
      }
      const side: Side =
        getComputedStyle(root).writingMode === 'vertical-rl'
          ? 'left'
          : 'bottom';
      let opening = false;
      if (anchored?.element !== place.anchor || anchored.side !== side) {
        opening = true;
        release();
        anchored = {
          element: place.anchor,
          side,
          margin: place.anchor.style.getPropertyValue(`margin-${side}`),
          baseMargin: Number.parseFloat(
            getComputedStyle(place.anchor).getPropertyValue(`margin-${side}`),
          ),
        };
      }
      const { element, baseMargin } = anchored;
      element.toggleAttribute(
        ACTIVE_ATTRIBUTE,
        place.found && place.range === null,
      );
      if (place.range === null) {
        CSS.highlights.delete(FOCUS_HIGHLIGHT);
      } else {
        CSS.highlights.set(FOCUS_HIGHLIGHT, new Highlight(place.range));
      }
      card.toggleAttribute(LOST_ATTRIBUTE, !place.found);

      const viewport = document.documentElement.clientWidth;
      if (side === 'left') {
        const width = Math.min(MIN_WIDTH_PX, viewport - EDGE_PX * 2);
        element.style.marginLeft = `${baseMargin + width + GAP_PX * 2}px`;
        if (opening) {
          // カードは本文を横にスクロールする容器の外にあるので、入力欄にフォーカスしても容器は送られない
          const { scrollMarginLeft } = element.style;
          element.style.scrollMarginLeft = `${GAP_PX + width + EDGE_PX}px`;
          element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          element.style.scrollMarginLeft = scrollMarginLeft;
        }
        const rect = element.getBoundingClientRect();
        card.style.top = `${rect.top + window.scrollY}px`;
        card.style.left = `${rect.left + window.scrollX - GAP_PX - width}px`;
        card.style.width = `${width}px`;
        return;
      }
      const rect = element.getBoundingClientRect();
      const width = Math.min(
        Math.max(rect.width, MIN_WIDTH_PX),
        viewport - EDGE_PX * 2,
      );
      const left = Math.min(
        Math.max(rect.left, EDGE_PX),
        viewport - width - EDGE_PX,
      );
      card.style.top = `${rect.bottom + window.scrollY + GAP_PX}px`;
      card.style.left = `${left + window.scrollX}px`;
      card.style.width = `${width}px`;
      element.style.marginBottom = `${baseMargin + card.offsetHeight + GAP_PX * 2}px`;
    };

    // 余白を広げると body の大きさが変わるので、ResizeObserver の通知の中で広げると通知が巡り続ける。次の描画の前に回す
    const schedule = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };

    update();
    const resizeObserver = new ResizeObserver(schedule);
    resizeObserver.observe(card);
    resizeObserver.observe(document.body);
    const mutationObserver = new MutationObserver(schedule);
    mutationObserver.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    window.addEventListener('resize', schedule);
    document.addEventListener('scroll', schedule, {
      capture: true,
      passive: true,
    });
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener('resize', schedule);
      document.removeEventListener('scroll', schedule, { capture: true });
      release();
      if (card.matches(':popover-open')) {
        card.hidePopover();
      }
    };
  }, [cardRef, rootRef, target, changes]);
};

const ReviewCard: FC<{
  label: string;
  rootRef: RefObject<Element | null>;
  target: ReviewTarget;
  changes: readonly ReviewChange[];
  children: ReactNode;
}> = ({ label, rootRef, target, changes, children }) => {
  const cardRef = useRef<HTMLElement>(null);
  useAnchoredCard(cardRef, rootRef, target, changes);

  return (
    <section
      aria-label={label}
      className={styles.card}
      popover="manual"
      ref={cardRef}
    >
      <p className={styles.lost}>
        直したあとで元の場所も直したあとの文も見つからないので、近くの見出しの下に出しています
      </p>
      {children}
    </section>
  );
};

const DiffPartView: FC<{ part: DiffPart }> = ({ part }) => {
  switch (part.kind) {
    case 'removed':
      return <del className={styles.removed}>{part.text}</del>;
    case 'added':
      return <ins className={styles.added}>{part.text}</ins>;
    case 'same':
      return part.text;
    default: {
      const unexpected: never = part.kind;
      throw new Error(`未対応の差分: ${String(unexpected)}`);
    }
  }
};

const ChangeList: FC<{ changes: readonly ReviewChange[] }> = ({ changes }) => (
  <ol aria-label="直した所" className={styles.changes}>
    {changes.map((change, index) => (
      // oxlint-disable-next-line react/no-array-index-key -- 返事の直した所は並べ替わらず、同じ組が2つ並ぶこともあるので、順番で見分ける
      <li className={styles.change} key={index}>
        {wordDiffOf(change.before, change.after).map((part, partIndex) => (
          // oxlint-disable-next-line react/no-array-index-key -- 差分の切れ目は直す前と後の文から決まり、並べ替わらない
          <DiffPartView key={partIndex} part={part} />
        ))}
      </li>
    ))}
  </ol>
);

const textOf = (formData: FormData): string => {
  const value = formData.get('text');
  return typeof value === 'string' ? value.trim() : '';
};

const submitOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
  if (event.key !== 'Enter' || event.shiftKey) {
    return;
  }
  if (isComposing(event.nativeEvent)) {
    return;
  }
  event.preventDefault();
  event.currentTarget.form?.requestSubmit();
};

// 文を選ぶと入力欄へフォーカスを移すので、本文の選択はそこで消える。入力欄で何も選ばずにコピーしたら、本文で選んでいた文を渡す
const copySelectedText =
  (selectedText: string | null) =>
  (event: ClipboardEvent<HTMLTextAreaElement>): void => {
    const { selectionStart, selectionEnd } = event.currentTarget;
    if (selectedText === null || selectionStart !== selectionEnd) {
      return;
    }
    event.preventDefault();
    event.clipboardData.setData('text/plain', selectedText);
  };

const Composer: FC<{
  label: string;
  placeholder: string;
  submitLabel: string;
  onSubmit: (text: string) => Promise<unknown>;
  onCancel?: () => void;
  onCopy?: (event: ClipboardEvent<HTMLTextAreaElement>) => void;
  inputRef: Ref<HTMLTextAreaElement>;
}> = ({
  label,
  placeholder,
  submitLabel,
  onSubmit,
  onCancel,
  onCopy,
  inputRef,
}) => (
  <form
    action={async (formData) => {
      const text = textOf(formData);
      if (text !== '') {
        await onSubmit(text);
      }
    }}
    className={styles.composer}
  >
    <Textarea
      aria-label={label}
      autoResize
      name="text"
      onCopy={onCopy}
      onKeyDown={submitOnEnter}
      placeholder={placeholder}
      ref={inputRef}
      required
      rows={2}
    />
    <div className={styles.composerActions}>
      {onCancel !== undefined && (
        <Button color="base" onClick={onCancel} size="sm" variant="skeleton">
          やめる
        </Button>
      )}
      <Button size="sm" type="submit">
        {submitLabel}
      </Button>
    </div>
  </form>
);

export const DraftCard: FC<{
  rootRef: RefObject<Element | null>;
  target: ReviewTarget;
  selectedText: string | null;
  client: ReviewClient;
  inputRef: Ref<HTMLTextAreaElement>;
  onDone: () => void;
}> = ({ rootRef, target, selectedText, client, inputRef, onDone }) => (
  <ReviewCard
    changes={NO_CHANGES}
    label="新しいコメント"
    rootRef={rootRef}
    target={target}
  >
    <Composer
      inputRef={inputRef}
      label="コメント"
      onCancel={onDone}
      onCopy={copySelectedText(selectedText)}
      onSubmit={async (text) => {
        if (await client.open(target, text)) {
          onDone();
        }
      }}
      placeholder="どう直してほしいか（Shift+Enter で改行）"
      submitLabel="コメントを残す"
    />
  </ReviewCard>
);

export const ThreadCard: FC<{
  rootRef: RefObject<Element | null>;
  thread: ReviewThread;
  client: ReviewClient;
  inputRef: Ref<HTMLTextAreaElement>;
  onClose: () => void;
}> = ({ rootRef, thread, client, inputRef, onClose }) => (
  <ReviewCard
    changes={changesOf(thread)}
    label="コメント"
    rootRef={rootRef}
    target={thread.target}
  >
    <div className={styles.head}>
      {thread.status === 'open' ? (
        <Badge label="反映待ち" size="sm" tone="warning" />
      ) : (
        <Badge label="反映済み" size="sm" tone="success" />
      )}
      <div className={styles.actions}>
        {thread.status === 'open' ? (
          <IconButton
            action={async () => {
              if (await client.remove(thread.id)) {
                onClose();
              }
            }}
            color="base"
            label="スレッドを消す"
            size="sm"
          >
            <TrashIcon size="sm" />
          </IconButton>
        ) : (
          <Button
            action={async () => {
              if (await client.confirm([thread.id])) {
                onClose();
              }
            }}
            color="base"
            size="sm"
            startIcon={<CheckIcon size="sm" />}
            variant="outline"
          >
            確認済みにする
          </Button>
        )}
        <IconButton color="base" label="閉じる" onClick={onClose} size="sm">
          <XIcon size="sm" />
        </IconButton>
      </div>
    </div>
    <ol className={styles.messages}>
      {thread.messages.map((message) => (
        <li
          className={styles.message}
          data-author={message.author}
          key={message.createdAt}
        >
          <span className={styles.author}>{AUTHOR_LABEL[message.author]}</span>
          <p className={styles.messageText}>{message.text}</p>
          {message.author === 'claude' && message.changes.length > 0 && (
            <ChangeList changes={message.changes} />
          )}
        </li>
      ))}
    </ol>
    <Composer
      inputRef={inputRef}
      label="追記"
      onSubmit={(text) => client.addMessage(thread.id, text)}
      placeholder={
        thread.status === 'open' ? '追記する' : '追記すると、もう一度反映を待つ'
      }
      submitLabel="追記する"
    />
  </ReviewCard>
);
