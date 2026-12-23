// 同期の異常や、持ち主が手を入れる必要のある変化。購読者には送らず、持ち主向けの概要に出す
export type SyncAlert = {
  title: string;
  body: string;
  // 同じ異常を同期のたびに重ねて残さないためのキー
  dedupeKey: string;
};

export const discoveryFailedAlert = (
  message: string,
  today: Temporal.PlainDate,
): SyncAlert => ({
  title: 'Browser Support同期: バージョン発見に失敗',
  body: message,
  dedupeKey: `browser-support:alert:discovery:${today.toString()}`,
});

export const majorChangedAlert = (
  version: string,
  major: number,
): SyncAlert => ({
  title: 'Browser Support同期: 上流メジャーバージョン変化',
  body: `web-features v${version} が公開されています。変換・検証の対応後に SUPPORTED_MAJOR を更新してください。それまで前回データで表示を継続します。`,
  dedupeKey: `browser-support:alert:major:v${String(major)}`,
});

export const upstreamStaleAlert = (
  version: string,
  staleDays: number,
): SyncAlert => ({
  title: 'Browser Support同期: 上流リリースが停滞',
  body: `web-features が ${String(staleDays)} 日以上更新されていません(現行 v${version})。上流の動向を確認してください。`,
  dedupeKey: `browser-support:alert:stale:v${version}`,
});

export const formatBrokenAlert = (
  version: string,
  message: string,
): SyncAlert => ({
  title: 'Browser Support同期: 上流フォーマットの破壊的変化',
  body: `v${version} の変換に失敗しました: ${message}`,
  dedupeKey: `browser-support:alert:format:v${version}`,
});

export const invariantRejectedAlert = (
  version: string,
  detail: string,
): SyncAlert => ({
  title: 'Browser Support同期: 検証で拒否',
  body: `v${version}: ${detail}`,
  dedupeKey: `browser-support:alert:invariant:v${version}`,
});

// main のビルドのターゲットはビルドのときに DB のフロアを読むので、外形監視が本番を
// デプロイし直すまで、古いフロアでビルドしたサイトが残ることを知らせる。
export const minVersionsChangedAlert = (version: string): SyncAlert => ({
  title: 'Browser Support: 最低対応バージョンが変化',
  body: `v${version} でブラウザ最低版フロアが変わりました。外形監視が本番のサイトをデプロイし直し、ビルドのターゲットを合わせます。`,
  dedupeKey: `browser-support:alert:min-versions:v${version}`,
});

export const warningAlert = (
  version: string,
  warnings: readonly string[],
): SyncAlert => ({
  title: 'Browser Support同期: 警告',
  body: `v${version}: ${warnings.join(' / ')}`,
  dedupeKey: `browser-support:alert:warning:v${version}`,
});
