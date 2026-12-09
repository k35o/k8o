import { PackageIcon } from '@k8ordo/ui/icons';

import { OgImage } from '@/components/site/og-image/og-image';

export async function GET(): Promise<Response> {
  return OgImage({
    title: 'Artifacts',
    description: '自作のライブラリやツール、設定をまとめています。',
    icon: PackageIcon,
  });
}
