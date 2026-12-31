'use client';

import { Button, Textarea } from '@k8ordo/ui';
import { ThumbsDownIcon, ThumbsUpIcon } from '@k8ordo/ui/icons';
import { useId, useOptimistic, useState, useTransition } from 'react';
import type { FC } from 'react';

import styles from './feedback-card.module.css';

const FEEDBACK_MAP = {
  good: 1,
  bad: 2,
} as const;

type Choice = keyof typeof FEEDBACK_MAP;

export const FeedbackCard: FC<{
  title: string;
  onSubmit: (feedback: 1 | 2 | null, comment: string) => Promise<boolean>;
}> = ({ title, onSubmit }) => {
  const textareaId = useId();
  const errorId = useId();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [comment, setComment] = useState('');
  const [isCommentSent, setIsCommentSent] = useState(false);
  const [isVoting, startVoting] = useTransition();
  const [isSending, setIsSending] = useOptimistic(false);

  const isInvalidComment = comment.length > 500;
  const isVoteLocked = choice !== null || isVoting;

  const vote = (key: Choice): void => {
    if (isVoteLocked) {
      return;
    }
    startVoting(async () => {
      if (await onSubmit(FEEDBACK_MAP[key], '')) {
        setChoice(key);
      }
    });
  };

  const sendComment = async (): Promise<void> => {
    setIsSending(true);
    if (await onSubmit(null, comment)) {
      setIsCommentSent(true);
    }
  };

  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <p className={styles.title} role="status">
          {choice === null
            ? title
            : isCommentSent
              ? 'コメントもありがとうございます！'
              : 'ありがとうございます！'}
        </p>
        {/* 押したボタンを disabled にするとフォーカスが落ちるので、aria-disabled で押せなくする */}
        <fieldset aria-label="フィードバック" className={styles.choices}>
          <button
            aria-disabled={isVoteLocked}
            aria-pressed={choice === 'good'}
            className={styles.pill}
            onClick={() => {
              vote('good');
            }}
            type="button"
          >
            <ThumbsUpIcon size="sm" />
            役に立った
          </button>
          <button
            aria-disabled={isVoteLocked}
            aria-pressed={choice === 'bad'}
            className={styles.pill}
            onClick={() => {
              vote('bad');
            }}
            type="button"
          >
            <ThumbsDownIcon size="sm" />
            いまひとつ
          </button>
        </fieldset>
      </div>
      {choice !== null && !isCommentSent && (
        <div className={styles.body}>
          <label className={styles.label} htmlFor={textareaId}>
            よければ理由を教えてください
          </label>
          <Textarea
            aria-describedby={isInvalidComment ? errorId : undefined}
            id={textareaId}
            invalid={isInvalidComment}
            onChange={(e) => {
              setComment(e.target.value);
            }}
            readOnly={isSending}
            rows={2}
            value={comment}
          />
          {isInvalidComment && (
            <p className={styles.error} id={errorId}>
              500文字以内でご記入ください
            </p>
          )}
          <div className={styles.actions}>
            <Button
              action={sendComment}
              aria-disabled={comment === '' || isInvalidComment}
              size="sm"
            >
              送信
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
