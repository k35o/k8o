'use client';

import { useToast } from '@k8ordo/ui';
import type { FC } from 'react';

import { FeedbackCard } from '@/features/blog/ui/feedback-card/feedback-card';
import { publicApi } from '@/shared/api/public-api';

const HELPFUL = 1;

const FAILED_MESSAGE =
  'フィードバックの送信に失敗しました。しばらくしてから再度お試しください。';

export const Feedback: FC<{
  slug: string;
  /** 「役に立った」を送れたとき */
  onHelpful?: () => void;
}> = ({ slug, onHelpful }) => {
  const { open } = useToast();
  return (
    <FeedbackCard
      onSubmit={async (feedbackId, comment) => {
        try {
          const res = await publicApi.public.blogs[':slug'].feedback.$post({
            param: { slug },
            json: { feedbackId, comment },
          });
          if (res.ok) {
            if (feedbackId === HELPFUL) onHelpful?.();
            return true;
          }
          open(
            'error',
            res.status === 404
              ? '指定されたブログが見つかりません'
              : FAILED_MESSAGE,
          );
        } catch {
          open('error', FAILED_MESSAGE);
        }
        return false;
      }}
      title="この記事は役に立ちましたか？"
    />
  );
};
