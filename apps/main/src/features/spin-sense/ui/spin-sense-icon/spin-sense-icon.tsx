import { BaseIcon } from '@k8ordo/ui/icons';
import type { BaseIconProps } from '@k8ordo/ui/icons';
import type { FC } from 'react';

/** 並んだ↑と↓ */
export const SpinSenseIcon: FC<Partial<BaseIconProps>> = ({ size = 'md' }) => (
  <BaseIcon
    renderItem={(props) => (
      <svg
        {...props}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.25"
        viewBox="0 0 16 16"
      >
        <path d="M5 13V3M2.25 5.75 5 3l2.75 2.75M11 3v10M8.25 10.25 11 13l2.75-2.75" />
      </svg>
    )}
    size={size}
  />
);
