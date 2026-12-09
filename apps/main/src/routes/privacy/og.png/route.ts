import { LockIcon } from '@k8ordo/ui/icons';

import { OgImage } from '@/components/site/og-image/og-image';

export async function GET(): Promise<Response> {
  return OgImage({
    title: 'Privacy',
    description:
      'k8o.meにおけるアクセス解析やお問い合わせ情報の取り扱いについて説明します。',
    icon: LockIcon,
  });
}
