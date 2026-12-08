import { PresentationIcon } from '@k8ordo/ui/icons';

import { OgImage } from '@/components/site/og-image/og-image';

export async function GET(): Promise<Response> {
  return OgImage({
    title: 'Talks',
    description: '過去の登壇テーマや資料へのリンクをまとめています。',
    icon: PresentationIcon,
  });
}
