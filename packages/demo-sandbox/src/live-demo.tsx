import { useState } from 'react';
import type { CSSProperties, FC } from 'react';

import type { ColorScheme, FrameEvent } from './connect.ts';
import { RunnerFrame, SrcdocFrame } from './iframes.tsx';
import { toLiveDemoEvent } from './live-demo-event.ts';
import type { LiveDemoEvent } from './live-demo-event.ts';
import { MESSAGE } from './messages.ts';
import type { Run } from './run.ts';

export type { LiveDemoEvent } from './live-demo-event.ts';

type Props = {
  // prepareRun が作ったもの。新しいものを渡すと動かし直す
  run: Run;
  // 書き換えた css。文書を読み直さずに差し替える
  css: string;
  // 書き換えた js を動かす、別のサイトのページ（runner-page.ts）
  runnerUrl: string;
  title: string;
  permissions?: string | undefined;
  colorScheme: ColorScheme;
  className?: string | undefined;
  // 今の run の知らせだけを届ける。shown は、結果の欄に見えている run
  onEvent: (event: LiveDemoEvent, shown: Run | undefined) => void;
};

// 行を minmax(0, 1fr) にしないと、欄が低いときに iframe が自然の高さ（150px）より縮まず、下が切れる
const STAGE_STYLE: CSSProperties = {
  display: 'grid',
  gridTemplate: 'minmax(0, 1fr) / minmax(0, 1fr)',
};

const FRAME_STYLE: CSSProperties = {
  gridArea: '1 / 1',
  inlineSize: '100%',
  blockSize: '100%',
  border: 0,
};

// 読者が書き換えたコードを動かす。新しい結果の準備ができるまで、前の結果を見せたまま裏で動かす
export const LiveDemo: FC<Props> = ({
  run,
  css,
  runnerUrl,
  title,
  permissions,
  colorScheme,
  className,
  onEvent,
}) => {
  const [shown, setShown] = useState<Run>();

  const handle = (message: FrameEvent): void => {
    if (message.type === MESSAGE.ready) setShown(run);
    const event = toLiveDemoEvent(message, run);
    if (event !== undefined) onEvent(event, shown);
  };

  const runs = shown === undefined || shown === run ? [run] : [shown, run];
  return (
    <div className={className} style={STAGE_STYLE}>
      {runs.map((each) => {
        const shared = {
          colorScheme,
          css,
          onEvent: (message: FrameEvent): void => {
            if (each === run) handle(message);
          },
          style:
            each === shown
              ? FRAME_STYLE
              : ({ ...FRAME_STYLE, visibility: 'hidden' } as const),
          title,
        };
        return each.place === 'runner' ? (
          <RunnerFrame
            {...shared}
            document={each.document}
            key={each.id}
            url={runnerUrl}
          />
        ) : (
          <SrcdocFrame
            {...shared}
            document={each.document}
            key={each.id}
            permissions={permissions}
          />
        );
      })}
    </div>
  );
};
