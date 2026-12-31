import { useState } from 'react';
import type { FC } from 'react';

import { MESSAGE } from '../messages.ts';
import type { ColorScheme } from './connect.ts';
import { SrcdocFrame } from './iframes.tsx';

type Props = {
  // buildDemoDocument が書いた文書。読み終えるまでは undefined で、空の枠を描く
  document: string | undefined;
  // やり直すときに増やす。同じ文書を最初から動かす
  attempt: number;
  title: string;
  // 例に渡す権限の名前を、空白で区切って並べる
  permissions?: string | undefined;
  colorScheme: ColorScheme;
  className?: string | undefined;
};

// 例をそのまま動かす iframe。高さは、例の文書の高さに合わせる
export const DemoFrame: FC<Props> = ({ attempt, ...props }) => {
  // やり直して iframe を作り直しても、次の高さが届くまで前の高さを保つ
  const [height, setHeight] = useState<number>();
  return (
    <SrcdocFrame
      {...props}
      key={attempt}
      onEvent={(event) => {
        if (event.type === MESSAGE.height) setHeight(event.height);
      }}
      style={height === undefined ? undefined : { blockSize: height }}
    />
  );
};
