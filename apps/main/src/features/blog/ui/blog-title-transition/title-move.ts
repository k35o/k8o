export type Box = { x: number; y: number; width: number; height: number };

type Motion = { keyframes: Keyframe[]; options: KeyframeAnimationOptions };

export type TitleMove = {
  /** 題名の枠の動き */
  group: Motion;
  /** 移る前の題名 */
  old: Motion;
  /** 移った後の題名 */
  new: Motion;
};

// 一覧の下の行からは遠く、同じ時間で飛ばすと速すぎる。動く幅をここまでにして、どの行からも
// 同じくらいの速さで着ける
const MAX_TRAVEL = 100;
const MIN_MS = 250;
const EXTRA_MS = 50;
const OLD_FADE_MS = 110;
const NEW_FADE_DELAY_MS = 90;

const MOVE_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)';

const translate = (x: number, y: number): string =>
  `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;

/**
 * 題名を `from` から `to` へ動かす。遠いときは元の場所で消し、行き先の近くから入れる
 */
export const planTitleMove = (from: Box, to: Box): TitleMove => {
  const distance = Math.hypot(from.x - to.x, from.y - to.y);
  const isNear = distance <= MAX_TRAVEL;
  const ratio = isNear ? 1 : MAX_TRAVEL / distance;
  const x = to.x + (from.x - to.x) * ratio;
  const y = to.y + (from.y - to.y) * ratio;
  const duration = MIN_MS + EXTRA_MS * Math.min(1, distance / MAX_TRAVEL);
  const stay = translate(from.x - x, from.y - y);

  return {
    group: {
      keyframes: [
        {
          transform: translate(x, y),
          width: `${from.width}px`,
          height: `${from.height}px`,
        },
        {
          transform: translate(to.x, to.y),
          width: `${to.width}px`,
          height: `${to.height}px`,
        },
      ],
      options: { duration, easing: MOVE_EASING, fill: 'both' },
    },
    old: {
      keyframes: [
        { opacity: 1, transform: stay },
        { opacity: 0, transform: stay },
      ],
      options: {
        duration: isNear ? duration : OLD_FADE_MS,
        easing: 'ease-out',
        fill: 'both',
      },
    },
    new: {
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
      options: isNear
        ? { duration, easing: 'ease-out', fill: 'both' }
        : {
            delay: NEW_FADE_DELAY_MS,
            duration: duration - NEW_FADE_DELAY_MS,
            easing: 'ease-out',
            fill: 'both',
          },
    },
  };
};
