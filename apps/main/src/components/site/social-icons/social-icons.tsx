'use client';

import { IconButton } from '@k8ordo/ui';
import type { FC } from 'react';

import { GitHubIcon } from '@/components/site/brand-icons/github-icon';
import { TwitterIcon } from '@/components/site/brand-icons/twitter-icon';

export const SocialIcons: FC = () => (
  <>
    <IconButton
      href="https://x.com/k8ome"
      label="Xのアカウント"
      rel="noopener noreferrer"
      target="_blank"
    >
      <TwitterIcon />
    </IconButton>
    <IconButton
      href="https://github.com/k35o"
      label="GitHubのアカウント"
      rel="noopener noreferrer"
      target="_blank"
    >
      <GitHubIcon />
    </IconButton>
  </>
);
