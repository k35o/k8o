import { BlendIcon } from '@k8ordo/ui/icons';

import { OgImage } from '@/components/site/og-image/og-image';

export async function GET(): Promise<Response> {
  return OgImage({
    title: 'Hex Sense',
    description: '色からHexコードを当てたり、Hexコードから色を選ぶクイズです。',
    icon: BlendIcon,
  });
}
