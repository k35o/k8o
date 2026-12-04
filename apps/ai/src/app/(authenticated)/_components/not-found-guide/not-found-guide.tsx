'use client';

import { Button, EmptyState } from '@k8ordo/ui';
import { PlusIcon, SearchIcon } from '@k8ordo/ui/icons';
import type { FC } from 'react';

import { AnchorLink } from '@/app/_components/anchor-link';

import { ToolHeader } from '../tool-frame';

import styles from './not-found-guide.module.css';

export const NotFoundGuide: FC = () => (
  <>
    <ToolHeader>
      <h1 className={styles.title}>見つかりません</h1>
    </ToolHeader>
    <div className={styles.body}>
      <EmptyState
        action={
          <Button
            color="primary"
            href="/chat"
            renderAnchor={(props) => <AnchorLink {...props} />}
            size="sm"
            startIcon={<PlusIcon size="sm" />}
            variant="solid"
          >
            新しいチャット
          </Button>
        }
        description="URL が間違っているか、削除された可能性があります。一覧から選び直すか、新しいチャットを始めてください。"
        icon={<SearchIcon size="lg" />}
        title="チャットや作ったものが見つかりません"
      />
    </div>
  </>
);
