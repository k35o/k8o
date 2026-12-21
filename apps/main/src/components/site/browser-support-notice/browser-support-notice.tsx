'use client';

import { useAppState } from '@k8ordo/state';
import { Alert } from '@k8ordo/ui';
import type { BrowserMinVersions } from '@repo/baseline/core-browsers';
import { useState } from 'react';
import type { FC } from 'react';

import type { ProbeId } from '@/features/browser-support/interface/baseline-support';

import { BrowserSupportNoticeModal } from './browser-support-notice-modal';
import { BROWSER_SUPPORT_MESSAGE } from './messages';
import { noticeState } from './notice-state';
import { isNoticeForced, useBaselineSupport } from './use-baseline-support';

import styles from './browser-support-notice.module.css';

export const BrowserSupportNotice: FC<{
  probeIds: readonly ProbeId[];
  recommendedVersions: BrowserMinVersions;
}> = ({ probeIds, recommendedVersions }) => {
  const isSupported = useBaselineSupport(probeIds);
  const [{ dismissed }, updateNotice] = useAppState(noticeState);
  const [isModalOpen, setIsModalOpen] = useState(false);

  if (isSupported) {
    return null;
  }

  // dev の ?browser-support-notice=force のときは、閉じた後でもプレビューできるよう
  // dismissed を無視する。
  if (dismissed && !isNoticeForced()) {
    return null;
  }

  return (
    <div className={styles.root}>
      <Alert
        action={
          <button
            className={styles.detailLink}
            onClick={() => {
              setIsModalOpen(true);
            }}
            type="button"
          >
            詳しくはこちら
          </button>
        }
        closeLabel="この通知を閉じる"
        message={BROWSER_SUPPORT_MESSAGE}
        onClose={() => {
          updateNotice({ dismissed: true });
        }}
        tone="warning"
      />
      <BrowserSupportNoticeModal
        isOpen={isModalOpen}
        recommendedVersions={recommendedVersions}
        onClose={() => {
          setIsModalOpen(false);
        }}
      />
    </div>
  );
};
