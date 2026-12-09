import { ShieldCheckIcon } from '@k8ordo/ui/icons';

import { OgImage } from '@/components/site/og-image/og-image';

export async function GET(): Promise<Response> {
  return OgImage({
    title: 'Browser Support',
    description: 'Webプラットフォーム機能のブラウザ対応状況を一覧します。',
    icon: ShieldCheckIcon,
  });
}
