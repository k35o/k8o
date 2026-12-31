import { Alert, Button } from '@k8ordo/ui';
import type { FC } from 'react';

export const SectionError: FC = () => (
  <Alert
    action={
      <Button
        onClick={() => {
          window.location.reload();
        }}
        size="sm"
        variant="outline"
      >
        ページを再読み込み
      </Button>
    }
    message="この部分を表示できませんでした"
    tone="error"
  />
);
