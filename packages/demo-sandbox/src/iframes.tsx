import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, FC, RefObject } from 'react';

import { toDemoAllow } from './allow.ts';
import { connectFrame } from './connect.ts';
import type { ColorScheme, Connection } from './connect.ts';
import { ORIGIN_PLACEHOLDER } from './document-parts.ts';
import { MESSAGE } from './messages.ts';
import type { FrameMessage } from './messages.ts';
import { DEMO_TRUSTED_TYPES_POLICY } from './trusted-types.ts';

let policy: TrustedTypePolicy | undefined;

// 中身を確かめずに通す。安全なのは、下の SrcdocFrame の sandbox の iframe にしか入れないからで、ほかの所に
// 入れると、例の html が埋め込む側の origin で動く。このファイルの外に出さない。policy はブラウザでしか作れず、
// 同じ名前で二度作ると違反になるので、初めて使うときに一度だけ作る
const trust = (document: string): TrustedHTML => {
  policy ??= window.trustedTypes.createPolicy(DEMO_TRUSTED_TYPES_POLICY, {
    createHTML: (input) => input,
  });
  return policy.createHTML(
    document.replaceAll(ORIGIN_PLACEHOLDER, window.location.origin),
  );
};

type Props = {
  document: string | undefined;
  title: string;
  permissions?: string | undefined;
  colorScheme: ColorScheme;
  // 書き換えた css。渡すと、文書を読み直さずに差し替える
  css?: string | undefined;
  onEvent: (event: FrameMessage) => void;
  className?: string | undefined;
  style?: CSSProperties | undefined;
};

const useConnection = ({
  colorScheme,
  css,
  onEvent,
}: Pick<
  Props,
  'colorScheme' | 'css' | 'onEvent'
>): RefObject<HTMLIFrameElement | null> => {
  const frame = useRef<HTMLIFrameElement>(null);
  const connection = useRef<Connection>(null);

  const sendLatest = useEffectEvent((): void => {
    connection.current?.send({ colorScheme, css });
  });
  const notify = useEffectEvent(onEvent);

  // useEffect だと、つなぐのが画面を描いたあとになって、その前に届いた合図を取りこぼす
  useLayoutEffect(() => {
    if (frame.current === null) return undefined;
    const connected = connectFrame(frame.current, (event) => {
      if (event.type === MESSAGE.ready) sendLatest();
      notify(event);
    });
    connection.current = connected;
    return () => {
      connected.close();
    };
  }, []);

  // 上のつなぎは、Suspense で隠れると外れ、戻るとつなぎ直す。ここが useEffect だと戻ったときに走り直さず、
  // 隠れているあいだに読み終えた例に、配色も css も届かない
  useLayoutEffect(() => {
    sendLatest();
  }, [colorScheme, css]);

  return frame;
};

export const SrcdocFrame: FC<Props> = ({
  document,
  title,
  permissions,
  colorScheme,
  css,
  onEvent,
  ...look
}) => {
  const frame = useConnection({ colorScheme, css, onEvent });
  // 許可した値は作るたびに別の値になり、描くたびに作ると、React が srcdoc を入れ直して例が最初から動く
  const [loaded, setLoaded] = useState<{
    document: string;
    html: TrustedHTML;
  }>();
  if (document !== undefined && document !== loaded?.document) {
    setLoaded({ document, html: trust(document) });
  }
  return (
    <iframe
      {...look}
      allow={toDemoAllow(permissions)}
      ref={frame}
      // allow-forms は <form method="dialog"> と submit のイベントのため。送信は例の文書の form-action 'none' が
      // 止める。allow-same-origin を足すと、例が埋め込む側の origin で動き、自分の sandbox を外せる
      sandbox="allow-scripts allow-forms"
      // @types/react の srcDoc は文字列だけを受けるが、React は値を変えずに setAttribute に渡す
      srcDoc={loaded?.html as string | undefined}
      title={title}
    />
  );
};
