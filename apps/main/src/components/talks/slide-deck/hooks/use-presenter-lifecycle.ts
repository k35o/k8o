'use client';

import { useEffect } from 'react';

import { holdViewerLock, watchViewer } from './watch-viewer';

export const useHoldViewerLock = ({
  slug,
  sessionId,
}: {
  slug: string;
  sessionId: string;
}): void => {
  useEffect(() => {
    if (sessionId === '') return undefined;
    return holdViewerLock({ slug, sessionId });
  }, [slug, sessionId]);
};

export const useClosePresenterOnViewerStop = ({
  slug,
  sessionId,
}: {
  slug: string;
  sessionId: string;
}): void => {
  useEffect(() => {
    if (sessionId === '') return undefined;
    return watchViewer({ slug, sessionId }, () => {
      window.close();
    });
  }, [slug, sessionId]);
};
