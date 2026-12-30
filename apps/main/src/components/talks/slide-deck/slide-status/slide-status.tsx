import type { FC } from 'react';

import { VisuallyHidden } from '@/components/site/visually-hidden/visually-hidden';

// 画面の枚数の表示は全画面と発表中に消え、数字だけでは何の数か伝わらないので、読み上げには別に知らせる
export const SlideStatus: FC<{ index: number; total: number }> = ({
  index,
  total,
}) => (
  <VisuallyHidden>
    <output>{`${total.toString()}枚中${(index + 1).toString()}枚目`}</output>
  </VisuallyHidden>
);
