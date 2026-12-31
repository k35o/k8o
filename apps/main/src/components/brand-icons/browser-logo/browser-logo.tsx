import type { FC } from 'react';

import chrome from './chrome.svg?no-inline';
import edge from './edge.svg?no-inline';
import firefox from './firefox.svg?no-inline';
import safari from './safari.svg?no-inline';

import styles from './browser-logo.module.css';

const SRC = { Chrome: chrome, Edge: edge, Firefox: firefox, Safari: safari };

const PIXELS = { sm: 16, lg: 32 };

export type BrowserName = keyof typeof SRC;

/**
 * ブラウザのロゴ。名前は読み上げないので、隣に書く。
 *
 * JSX の SVG で書くと、共通の JS と、対応状況を出した数だけ HTML に同じ図が入る。data: URI でも
 * 同じだけ入るので、?no-inline で小さいロゴもファイルのまま配る
 */
export const BrowserLogo: FC<{
  name: BrowserName;
  size: keyof typeof PIXELS;
}> = ({ name, size }) => (
  <img
    alt=""
    className={styles.root}
    data-size={size}
    height={PIXELS[size]}
    src={SRC[name]}
    width={PIXELS[size]}
  />
);
