import { OgImage } from '@/components/site/og-image/og-image';
import { BlackHoleIcon } from '@/features/black-hole/ui/black-hole-icon/black-hole-icon';

export async function GET(): Promise<Response> {
  return OgImage({
    title: 'Black Hole',
    description:
      'このサイトにブラックホールを放ち、文字を曲げて飲み込ませます。',
    icon: BlackHoleIcon,
  });
}
