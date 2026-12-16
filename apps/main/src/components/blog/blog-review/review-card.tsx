'use client';

import { Badge, Button, IconButton, Textarea } from '@k8ordo/ui';
import { TrashIcon, XIcon } from '@k8ordo/ui/icons';
import { useLayoutEffect, useRef } from 'react';
import type {
  ClipboardEvent,
  FC,
  KeyboardEvent,
  ReactNode,
  Ref,
  RefObject,
} from 'react';

import type {
  ReviewTarget,
  ReviewThread,
} from '@/features/blog-review/interface/review';

import type { ReviewClient } from './review-client';
import { placeOf } from './review-target';

import styles from './review-card.module.css';

const FOCUS_HIGHLIGHT = 'blog-review-focus';
const ACTIVE_ATTRIBUTE = 'data-review-active';
const LOST_ATTRIBUTE = 'data-lost';
const GAP_PX = 8;
const EDGE_PX = 16;
const MIN_WIDTH_PX = 320;

const AUTHOR_LABEL = {
  owner: 'あなた',
  claude: 'Claude',
} satisfies Record<ReviewThread['messages'][number]['author'], string>;

type Anchored = { element: HTMLElement; margin: string; baseMargin: number };

// 記事の中に要素を差し込むと、記事の CSS が当たり、React が持つ DOM も崩れる。
// そこでカードは top layer に重ねて置き、対象の下の余白をカードの高さだけ広げて場所を空ける
const useAnchoredCard = (
  cardRef: RefObject<HTMLElement | null>,
  rootRef: RefObject<Element | null>,
  target: ReviewTarget,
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
        anchored.element.style.marginBottom = anchored.margin;
        anchored.element.removeAttribute(ACTIVE_ATTRIBUTE);
        anchored = null;
      }
      CSS.highlights.delete(FOCUS_HIGHLIGHT);
    };

    const update = (): void => {
      const place = placeOf(root, target);
      if (place === null || !(place.anchor instanceof HTMLElement)) {
        release();
        return;
      }
      if (anchored?.element !== place.anchor) {
        release();
        anchored = {
          element: place.anchor,
          margin: place.anchor.style.marginBottom,
          baseMargin: Number.parseFloat(
            getComputedStyle(place.anchor).marginBottom,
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

      const rect = element.getBoundingClientRect();
      const viewport = document.documentElement.clientWidth;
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
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener('resize', schedule);
      release();
      if (card.matches(':popover-open')) {
        card.hidePopover();
      }
    };
  }, [cardRef, rootRef, target]);
};

const ReviewCard: FC<{
  label: string;
  rootRef: RefObject<Element | null>;
  target: ReviewTarget;
  children: ReactNode;
}> = ({ label, rootRef, target, children }) => {
  const cardRef = useRef<HTMLElement>(null);
  useAnchoredCard(cardRef, rootRef, target);

  return (
    <section
      aria-label={label}
      className={styles.card}
      popover="manual"
      ref={cardRef}
    >
      <p className={styles.lost}>
        直したあとで元の場所が見つからないので、近くの見出しの下に出しています
      </p>
      {children}
    </section>
  );
};

const textOf = (formData: FormData): string => {
  const value = formData.get('text');
  return typeof value === 'string' ? value.trim() : '';
};

const submitOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
  if (event.key !== 'Enter' || event.shiftKey) {
    return;
  }
  // oxlint-disable-next-line typescript/no-deprecated -- 変換を確定する Enter で送らない。Safari は確定の keydown より先に compositionend を届けて isComposing を下ろすので、keyCode の 229 でも見る
  if (event.nativeEvent.isComposing || event.keyCode === 229) {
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
  <ReviewCard label="新しいコメント" rootRef={rootRef} target={target}>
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
  <ReviewCard label="コメント" rootRef={rootRef} target={thread.target}>
    <div className={styles.head}>
      {thread.status === 'open' ? (
        <Badge label="反映待ち" size="sm" tone="warning" />
      ) : (
        <Badge label="反映済み" size="sm" tone="success" />
      )}
      <div className={styles.actions}>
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
