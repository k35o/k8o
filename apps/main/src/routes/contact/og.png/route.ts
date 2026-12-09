import { MailIcon } from '@k8ordo/ui/icons';

import { OgImage } from '@/components/site/og-image/og-image';

export async function GET(): Promise<Response> {
  return OgImage({
    title: 'Contact',
    description: 'k8oへの連絡手段の一覧です。',
    icon: MailIcon,
  });
}
