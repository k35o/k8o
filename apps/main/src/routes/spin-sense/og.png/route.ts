import { OgImage } from '@/components/og-image/og-image';
import { SpinSenseIcon } from '@/features/spin-sense/ui/spin-sense-icon/spin-sense-icon';

export async function GET(): Promise<Response> {
  return OgImage({
    title: 'Spin Sense',
    // OG 画像のフォントに↑と↓の字形が無い
    description:
      '上向きと下向きのどちらの矢印が入るか、もう決まっているマスを1つ見つけるパズルです。',
    icon: SpinSenseIcon,
  });
}
