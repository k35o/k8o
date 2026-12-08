import { BookTextIcon } from '@k8ordo/ui/icons';

import { OgImage } from '@/components/site/og-image/og-image';

export async function GET(): Promise<Response> {
  return OgImage({
    title: 'Blog',
    description: 'Webフロントエンドを中心に、日々のことも書いています。',
    icon: BookTextIcon,
  });
}
