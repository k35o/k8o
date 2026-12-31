import { posix } from 'node:path';

export const TEST_OR_STORY_PATTERN = /\.(?:test|stories)\.[cm]?[jt]sx?$/u;

export type AppSrcPath = {
  app: string;
  rel: string;
};

// 最後の `apps/<app>/src/` を基準にするため貪欲マッチにする
// （リポジトリの配置場所やテストfixtureのパスに同名セグメントが含まれても壊れない）。
const APP_SRC_PATTERN = /^.*\/apps\/([^/]+)\/src\/(.+)$/u;

export const parseAppSrcPath = (filename: string): AppSrcPath | null => {
  const match = APP_SRC_PATTERN.exec(filename.replaceAll('\\', '/'));
  if (!match) {
    return null;
  }
  const [, app, rel] = match;
  if (app === undefined || rel === undefined) {
    return null;
  }
  return { app, rel };
};

// specifier が指す先を、apps/<app>/src からの相対パスにする。src の中を指さなければ null
export const resolveInSrc = (rel: string, specifier: string): string | null => {
  if (specifier.startsWith('@/')) {
    return specifier.slice(2);
  }
  if (!specifier.startsWith('.')) {
    return null;
  }
  const resolved = posix.join(posix.dirname(rel), specifier);
  return resolved.startsWith('..') ? null : resolved;
};
