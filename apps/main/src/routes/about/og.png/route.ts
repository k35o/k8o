import { UserIcon } from '@k8ordo/ui/icons';

import { OgImage } from '@/components/site/og-image/og-image';

export async function GET(): Promise<Response> {
  return OgImage({
    title: 'About',
    description:
      'k8oのプロフィールと、このサイトで公開しているコンテンツの紹介です。',
    icon: UserIcon,
  });
}
