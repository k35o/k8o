// 記事の件数と要約の進み具合は概要（overview）から読む。feature をまたぐ読み取りは
// interface 同士でつなぐ（interface/sync.ts の通知の配線と同じ扱い）
export { getReadingListStatus } from '../application/reading-list-status.ts';
export type { ReadingListStatus } from '../application/reading-list-status.ts';
