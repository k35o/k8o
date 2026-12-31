import { BaseIcon } from '@k8ordo/ui/icons';
import type { BaseIconProps } from '@k8ordo/ui/icons';
import type { FC } from 'react';

/** 光の輪を傾けた、黒い穴 */
export const BlackHoleIcon: FC<Partial<BaseIconProps>> = ({ size = 'md' }) => (
  <BaseIcon
    renderItem={(props) => (
      <svg
        {...props}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.25"
        viewBox="0 0 16 16"
      >
        <circle cx="8" cy="8" fill="currentColor" r="3" stroke="none" />
        <path d="M4.2 6.6C2.2 7.9 1 9.5 1.5 10.6c.8 1.7 4.4 1.3 8-.4s5.8-4.3 5-6c-.5-1.1-2.2-1.3-4.3-.8" />
      </svg>
    )}
    size={size}
  />
);
