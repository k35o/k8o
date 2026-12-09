import { ListIcon } from '@k8ordo/ui/icons';

import { OgImage } from '@/components/site/og-image/og-image';

export async function GET(): Promise<Response> {
  return OgImage({
    title: 'Readings',
    description: 'AIとWebフロントエンドまわりの記事を集めています。',
    icon: ListIcon,
  });
}
