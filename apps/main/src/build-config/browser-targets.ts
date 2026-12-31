import type { BrowserMinVersions } from '@repo/baseline/core-browsers';
import type { Plugin } from 'vite';

// build.target（esbuild の名前）と Lightning CSS には Android の Chrome・Firefox の名前が無く、
// デスクトップの名前で数える。フロアの2つの版は、低いほうにそろえる
const TARGET_NAMES = [
  ['chrome', 'chrome', 'chrome'],
  ['chrome_android', 'chrome', 'chrome'],
  ['edge', 'edge', 'edge'],
  ['firefox', 'firefox', 'firefox'],
  ['firefox_android', 'firefox', 'firefox'],
  ['safari', 'safari', 'safari'],
  ['safari_ios', 'ios', 'ios_saf'],
] as const;

type BrowserTargets = {
  build: string[];
  lightningcss: Record<string, number>;
};

// Lightning CSS は版を major << 16 | minor << 8 | patch の数で受け取る
const encode = (version: string): number => {
  const [major = 0, minor = 0, patch = 0] = version.split('.').map(Number);
  return (major << 16) | (minor << 8) | patch;
};

export const browserTargets = (floor: BrowserMinVersions): BrowserTargets => {
  const lowest = new Map<
    string,
    { version: string; lightningcss: string; encoded: number }
  >();
  for (const [browser, build, lightningcss] of TARGET_NAMES) {
    const version = floor[browser];
    if (version === undefined) {
      throw new Error(`${browser} の最低版が無い`);
    }
    const encoded = encode(version);
    const current = lowest.get(build);
    if (current === undefined || encoded < current.encoded) {
      lowest.set(build, { version, lightningcss, encoded });
    }
  }
  return {
    build: [...lowest].map(([build, { version }]) => `${build}${version}`),
    lightningcss: Object.fromEntries(
      [...lowest.values()].map(({ lightningcss, encoded }) => [
        lightningcss,
        encoded,
      ]),
    ),
  };
};

// 外形監視（browser-support-monitor.yml）は、サイトのこの版が DB の active の版と違えば本番をデプロイし直す
export const emitBrowserTargetsVersion = (upstreamVersion: string): Plugin => ({
  name: 'k8o:browser-targets-version',
  applyToEnvironment: (environment) => environment.config.consumer === 'client',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'browser-targets.json',
      source: `${JSON.stringify({ upstreamVersion })}\n`,
    });
  },
});
