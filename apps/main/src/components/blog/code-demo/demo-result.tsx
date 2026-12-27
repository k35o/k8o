'use client';

import { useColorScheme } from '@k8ordo/color-scheme';
import { Button } from '@k8ordo/ui';
import { DemoFrame } from '@repo/demo-sandbox/demo-frame';
import { useState } from 'react';
import type { FC, ReactNode, Ref } from 'react';

import styles from './demo-result.module.css';

type Props = {
  name: string;
  allow?: string | undefined;
  demoDocument?: string | undefined;
  replayIcon: ReactNode;
  onReplay: () => void;
  // やり直すの前に並べるボタン
  actions?: ReactNode;
  ref?: Ref<HTMLDivElement>;
};

export const DemoResult: FC<Props> = ({
  name,
  allow,
  demoDocument,
  replayIcon,
  onReplay,
  actions,
  ref,
}) => {
  const [{ scheme }] = useColorScheme();
  const [runCount, setRunCount] = useState(0);

  return (
    <div className={styles.root} ref={ref}>
      <div className={styles.toolbar}>
        <span className={styles.label}>結果</span>
        <div className={styles.actions}>
          {actions}
          <Button
            color="base"
            onClick={() => {
              setRunCount((count) => count + 1);
              onReplay();
            }}
            size="sm"
            startIcon={replayIcon}
            variant="skeleton"
          >
            やり直す
          </Button>
        </div>
      </div>
      <DemoFrame
        attempt={runCount}
        className={styles.preview}
        colorScheme={scheme}
        document={demoDocument}
        permissions={allow}
        title={`${name} の結果`}
      />
    </div>
  );
};
