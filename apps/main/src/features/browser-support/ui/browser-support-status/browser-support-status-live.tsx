'use client';

import { Fragment, useState } from 'react';
import type { FC, FragmentInstance } from 'react';

import type { BrowserSupportFeature } from '@/features/browser-support/interface/queries';
import { useLiveSnapshot } from '@/shared/api/live-snapshot';
import { publicApi, readOrNull } from '@/shared/api/public-api';

import { BrowserSupportStatusView } from './browser-support-status-view';

const loadFeature = async (
  featureId: string,
): Promise<BrowserSupportFeature | null> => {
  const body = await readOrNull(
    publicApi.public['browser-support'].features[':featureId'].$get({
      param: { featureId },
    }),
  );
  return body?.feature ?? null;
};

type Props = {
  featureId: string;
  feature: BrowserSupportFeature | null;
};

const LatestStatus: FC<Props> = ({ featureId, feature }) => {
  const latest = useLiveSnapshot(
    `browser-support/features/${featureId}`,
    () => loadFeature(featureId),
    feature,
  );
  return <BrowserSupportStatusView feature={latest} />;
};

// 機能をまとめた記事には何十個も並ぶので、画面に近づいたものだけ最新の値を読む
export const BrowserSupportStatusLive: FC<Props> = ({ featureId, feature }) => {
  // ビルドの値が無いと描く要素も無く、近づいたかを見られないので、すぐに読む
  const [isNear, setIsNear] = useState(feature === null);

  const observeStatus = (
    fragment: FragmentInstance | null,
  ): (() => void) | undefined => {
    if (fragment === null) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
        observer.disconnect();
        setIsNear(true);
      },
      { rootMargin: '100%' },
    );
    fragment.observeUsing(observer);
    return () => {
      observer.disconnect();
    };
  };

  if (isNear) return <LatestStatus feature={feature} featureId={featureId} />;
  return (
    <Fragment ref={observeStatus}>
      <BrowserSupportStatusView feature={feature} />
    </Fragment>
  );
};
