import type { ReactNode } from 'react';

export type Slide = {
  content: ReactNode;
  // 発表者ノート。無ければ空の文字列
  notes: string;
};
