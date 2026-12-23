// 版は UA から取れない（iOS は固定値、iPad の Firefox は Mac の Safari を名乗る）ので、機能があるかを試す。
/**
 * 記事が紹介した機能を、ページから試す関数。キーは web-features の feature ID。
 *
 * 足すときは、その機能の版を決めている BCD のキーを試し、Android と iOS の WebView でも
 * 使えることを確かめる。Baseline は WebView を見ないので、WebView で外されている機能
 * （navigator.globalPrivacyControl など）を試すと、アプリ内ブラウザに誤って警告が出る。
 */
export const BASELINE_PROBES = {
  'anchor-positioning': () =>
    CSS.supports('position-visibility', 'anchor-valid'),
  'background-clip-border-area': () =>
    CSS.supports('background-clip', 'border-area'),
  'blocking-render': () => 'blocking' in HTMLLinkElement.prototype,
  closewatcher: () => 'CloseWatcher' in globalThis,
  'contrast-color': () => CSS.supports('color', 'contrast-color(red)'),
  'cross-document-view-transitions': () =>
    'CSSViewTransitionRule' in globalThis,
  'details-content': () => CSS.supports('selector(::details-content)'),
  'dialog-closedby': () => 'closedBy' in HTMLDialogElement.prototype,
  'explicit-resource-management': () => 'DisposableStack' in globalThis,
  'field-sizing': () => CSS.supports('field-sizing', 'content'),
  getallrecords: () => 'getAllRecords' in IDBObjectStore.prototype,
  getorinsert: () => 'getOrInsert' in Map.prototype,
  highlightsfrompoint: () =>
    'HighlightRegistry' in globalThis &&
    'highlightsFromPoint' in HighlightRegistry.prototype,
  'invoker-commands': () => 'command' in HTMLButtonElement.prototype,
  'iterator-concat': () => 'Iterator' in globalThis && 'concat' in Iterator,
  'iterator-includes': () =>
    'Iterator' in globalThis && 'includes' in Iterator.prototype,
  'iterator-join': () =>
    'Iterator' in globalThis && 'join' in Iterator.prototype,
  'iterator-zip-zipkeyed': () => 'Iterator' in globalThis && 'zip' in Iterator,
  'light-dark-image': () =>
    CSS.supports(
      'background-image',
      'light-dark(linear-gradient(red, red), linear-gradient(red, red))',
    ),
  'math-sum-precise': () => 'sumPrecise' in Math,
  'media-pseudos': () => CSS.supports('selector(:playing)'),
  'open-pseudo': () => CSS.supports('selector(:open)'),
  'random-function': () => CSS.supports('width', 'random(1px, 2px)'),
  requestclose: () => 'requestClose' in HTMLDialogElement.prototype,
  'revert-rule': () => CSS.supports('color', 'revert-rule'),
  'shape-function': () =>
    CSS.supports('clip-path', 'shape(from 0 0, line to 1px 1px)'),
  'sibling-count': () => CSS.supports('order', 'sibling-index()'),
  'supports-at-rule': () => CSS.supports('at-rule(@supports)'),
  temporal: () => 'Temporal' in globalThis,
  'text-box': () => CSS.supports('text-box', 'trim-both cap alphabetic'),
  'toggleevent-source': () =>
    'ToggleEvent' in globalThis && 'source' in ToggleEvent.prototype,
} satisfies Record<string, () => boolean>;

export type ProbeId = keyof typeof BASELINE_PROBES;

export const isProbeId = (featureId: string): featureId is ProbeId =>
  Object.hasOwn(BASELINE_PROBES, featureId);

/** 渡した機能に、このブラウザがすべて対応しているか。ブラウザでだけ呼べる */
export const supportsBaseline = (probeIds: readonly ProbeId[]): boolean =>
  probeIds.every((id) => BASELINE_PROBES[id]());
