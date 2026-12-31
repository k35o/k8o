import { bendAt, REACH, SHADOW } from './gravity.ts';

export type Ring = {
  /** この帯が受け持つ、中心からの距離。アインシュタイン半径を1とする */
  outer: number;
  inner: number;
  /** この帯の中でいちばん大きいずれ。地図の色の幅（0 から 255）を、これに割り当てる */
  most: number;
};

const EDGES = [3, 1.9, 1.3, 0.9, 0.65, SHADOW] as const;

/**
 * ずれの地図を、半径で分けた帯。1色は256段階しか無く、1枚で済ませると、ずれの小さい外側で文字がぎざぎざに
 * なる。帯ごとに幅を合わせ、刻みを細かくする
 */
export const RINGS: readonly Ring[] = EDGES.slice(0, -1).map((outer, index) => {
  const inner = EDGES[index + 1] ?? SHADOW;
  return { outer, inner, most: 1 / inner };
});

// 帯の境目は、広げて描くとぼけて薄くなる。隣とこの画素数だけ重ね、下の絵を透けさせない
const OVERLAP = 3;

/**
 * 帯の地図を size 四方の RGBA で返す。赤が横、緑が縦のずれで、真ん中の 127.5 がずれなし。
 * feDisplacementMap の scale に most の2倍を渡すと、元の長さに戻る
 */
export const paintRing = (
  { outer, inner, most }: Ring,
  size: number,
): Uint8ClampedArray<ArrayBuffer> => {
  const pixels = new Uint8ClampedArray(size * size * 4);
  const hollow = inner - (OVERLAP * 2 * outer) / size;
  for (let row = 0; row < size; row += 1) {
    const y = (((row + 0.5) / size) * 2 - 1) * outer;
    for (let column = 0; column < size; column += 1) {
      const x = (((column + 0.5) / size) * 2 - 1) * outer;
      const theta = Math.hypot(x, y);
      // 影の中は黒い円で隠れるので、most を越えるずれは切り捨ててよい
      const share = Math.min(most, bendAt(theta)) / theta / (2 * most);
      const at = (row * size + column) * 4;
      pixels[at] = Math.round(127.5 - x * share * 255);
      pixels[at + 1] = Math.round(127.5 - y * share * 255);
      pixels[at + 3] = theta < outer && theta > hollow ? 255 : 0;
    }
  }
  return pixels;
};

/** レンズの届く円を塗った画像。元の絵からこの形をくり抜き、曲げた絵の下に透けさせない */
export const paintDisc = (size: number): Uint8ClampedArray<ArrayBuffer> => {
  const pixels = new Uint8ClampedArray(size * size * 4);
  const reach = REACH * (1 - (OVERLAP * 2) / size);
  for (let row = 0; row < size; row += 1) {
    const y = (((row + 0.5) / size) * 2 - 1) * REACH;
    for (let column = 0; column < size; column += 1) {
      const x = (((column + 0.5) / size) * 2 - 1) * REACH;
      if (Math.hypot(x, y) < reach) pixels[(row * size + column) * 4 + 3] = 255;
    }
  }
  return pixels;
};
