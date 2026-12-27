const RELOAD_GRACE_MS = 5000;

type ViewerTab = { slug: string; sessionId: string };

const lockName = ({ slug, sessionId }: ViewerTab): string =>
  `slides-viewer:${slug}:${sessionId}`;

// 観覧のタブが開いていることを、Web Locks のロックを持ち続けて示す。隠れたタブは setInterval が 1 分に 1 回まで
// 間引かれ、定期の知らせでは閉じたタブと見分けられない。ロックはタブを閉じるとブラウザが手放す
export const holdViewerLock = (tab: ViewerTab): (() => void) => {
  const { promise, resolve } = Promise.withResolvers<undefined>();
  void navigator.locks.request(
    lockName(tab),
    // 複製したタブも同じ session を持つので、どれか 1 つが開いていれば続ける
    { mode: 'shared' },
    async () => promise,
  );
  return () => {
    resolve(undefined);
  };
};

// 観覧のタブが無くなったら onStop を 1 度呼ぶ。再読み込みでもロックは一度手放されるので、少し待って確かめ直す
export const watchViewer = (
  tab: ViewerTab,
  onStop: () => void,
): (() => void) => {
  const controller = new AbortController();
  const { signal } = controller;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const waitForRelease = (): void => {
    navigator.locks
      .request(lockName(tab), { signal }, () => {
        timeoutId = setTimeout(confirmStop, RELOAD_GRACE_MS);
      })
      .catch((error: unknown) => {
        if (!signal.aborted) throw error;
      });
  };

  const confirmStop = (): void => {
    void navigator.locks.request(
      lockName(tab),
      { ifAvailable: true },
      (lock) => {
        if (signal.aborted) return;
        if (lock === null) waitForRelease();
        else onStop();
      },
    );
  };

  waitForRelease();
  return () => {
    controller.abort();
    clearTimeout(timeoutId);
  };
};
