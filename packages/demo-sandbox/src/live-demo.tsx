import { useState } from 'react';
import type { CSSProperties, FC } from 'react';

import type { ColorScheme } from './connect.ts';
import { SrcdocFrame } from './iframes.tsx';
import { toLiveDemoEvent } from './live-demo-event.ts';
import type { LiveDemoEvent } from './live-demo-event.ts';
import { MESSAGE } from './messages.ts';
import type { FrameMessage } from './messages.ts';
import type { Run } from './run.ts';

export type { LiveDemoEvent } from './live-demo-event.ts';

type Props = {
  // prepareRun が作ったもの。新しいものを渡すと動かし直す
  run: Run;
  // 書き換えた css。文書を読み直さずに差し替える
  css: string;
  title: string;
  permissions?: string | undefined;
  colorScheme: ColorScheme;
  className?: string | undefined;
  // 今の run の知らせだけを届ける
  onEvent: (event: LiveDemoEvent) => void;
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
  title,
  permissions,
  colorScheme,
  className,
  onEvent,
}) => {
  const [shown, setShown] = useState<Run>();

  const handle = (message: FrameMessage): void => {
    if (message.type === MESSAGE.ready) setShown(run);
    const event = toLiveDemoEvent(message, run);
    if (event !== undefined) onEvent(event);
  };

  const runs = shown === undefined || shown === run ? [run] : [shown, run];
  return (
    <div className={className} style={STAGE_STYLE}>
      {runs.map((each) => (
        <SrcdocFrame
          colorScheme={colorScheme}
          css={css}
          document={each.document}
          key={each.id}
          onEvent={(message) => {
            if (each === run) handle(message);
          }}
          permissions={permissions}
          style={
            each === shown
              ? FRAME_STYLE
              : { ...FRAME_STYLE, visibility: 'hidden' }
          }
          title={title}
        />
      ))}
    </div>
  );
};
