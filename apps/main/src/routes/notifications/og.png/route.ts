import { BellIcon } from '@k8ordo/ui/icons';

import { OgImage } from '@/components/site/og-image/og-image';

export async function GET(): Promise<Response> {
  return OgImage({
    title: '通知',
    description:
      'ReadingsとBrowser Supportの更新をプッシュ通知で受け取れます。',
    icon: BellIcon,
  });
}
