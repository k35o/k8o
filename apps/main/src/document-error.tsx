import type { ErrorProps } from '@k8ordo/framework';
import type { ReactNode } from 'react';

// RootErrorBoundary の外の失敗を受ける。スタイルや @k8ordo/ui が使えるとは限らず、どのページの JS にも
// 入るので、部品を使わずに書く
export default function DocumentError({ reset }: ErrorProps): ReactNode {
  return (
    <html lang="ja">
      <head>
        <title>問題が発生しました | k8o</title>
      </head>
      <body>
        <h1>問題が発生しました</h1>
        <p>
          予期しないエラーが発生しました。再読み込みしても解決しない場合は、時間をおいて再度お試しください。
        </p>
        <button onClick={reset} type="button">
          ページを再読み込み
        </button>
      </body>
    </html>
  );
}
