import { flushSync } from 'react-dom';

// 夜の海に潜るような、ゆっくりした切り替え。操作の応答の 0.3 秒には合わせない
const SPREAD_MS = 550;

const isTransitionPart = (animation: Animation): boolean =>
  animation.effect instanceof KeyframeEffect &&
  (animation.effect.pseudoElement?.startsWith('::view-transition') ?? false);

/** `change` で変わった後の画面を、`origin` の真ん中から円く広げて見せる */
export const spreadFrom = (origin: Element, change: () => void): void => {
  if (
    !('startViewTransition' in document) ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    change();
    return;
  }

  const { left, top, width, height } = origin.getBoundingClientRect();
  const x = left + width / 2;
  const y = top + height / 2;

  // 変わった後の画面を写すので、React の描き替えを待たずに済ませる
  const transition = document.startViewTransition(() => {
    flushSync(change);
  });

  const spread = async (): Promise<void> => {
    await transition.ready;
    // ブラウザが付ける重ね合わせを外し、前の画面の上に、後の画面を広げる
    for (const animation of document.getAnimations()) {
      if (isTransitionPart(animation)) animation.cancel();
    }
    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    const spreading = document.documentElement.animate(
      {
        clipPath: [
          `circle(0px at ${x}px ${y}px)`,
          `circle(${radius}px at ${x}px ${y}px)`,
        ],
      },
      {
        duration: SPREAD_MS,
        easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
        fill: 'both',
        pseudoElement: '::view-transition-new(root)',
      },
    );
    // 終わっても残るので外す。残すと、次のページの切り替えにもかかる
    await transition.finished;
    spreading.cancel();
  };
  // 途中で次の切り替えが始まったときや、画面が隠れているときは、広げずに切り替わる
  spread().catch(() => undefined);
};
