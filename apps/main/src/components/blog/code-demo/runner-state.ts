import { defineMemoryState } from '@k8ordo/state';

// 実行ページが固まったか、読めなかったあとの待ち。どの例から開いた実行ページも1つのプロセスを共有するので、サイトで1つ持つ
export const runnerState = defineMemoryState('demo-runner', {
  initial: { isResting: false },
});
