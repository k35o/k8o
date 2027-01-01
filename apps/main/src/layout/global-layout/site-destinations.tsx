import { href } from '@k8ordo/framework';
import {
  BlendIcon,
  BookTextIcon,
  ListIcon,
  PackageIcon,
  PaletteIcon,
  PresentationIcon,
  ShieldCheckIcon,
} from '@k8ordo/ui/icons';

import { BlackHoleIcon } from '@/features/black-hole/ui/black-hole-icon/black-hole-icon';
import { SpinSenseIcon } from '@/features/spin-sense/ui/spin-sense-icon/spin-sense-icon';

export const LINKS = [
  { label: 'Blog', path: href('/blog'), icon: <BookTextIcon size="md" /> },
  {
    label: 'Talks',
    path: href('/talks'),
    icon: <PresentationIcon size="md" />,
  },
  {
    label: 'Artifacts',
    path: href('/artifacts'),
    icon: <PackageIcon size="md" />,
  },
  {
    label: 'Readings',
    path: href('/reading-list'),
    icon: <ListIcon size="md" />,
  },
] as const;

export const LAB = [
  {
    label: 'Hex Sense',
    path: href('/hex-sense'),
    description: '色を見て Hex コードを当てる。',
    icon: <BlendIcon size="md" />,
    external: false,
  },
  {
    label: 'Spin Sense',
    path: href('/spin-sense'),
    description: '↑か↓に決まるマスを見つける。',
    icon: <SpinSenseIcon size="md" />,
    external: false,
  },
  {
    label: 'matière',
    path: 'https://matiere.k8o.me',
    description: 'へらで絵の具をのせて描く。',
    icon: <PaletteIcon size="md" />,
    external: true,
  },
  {
    label: 'Browser Support',
    path: href('/browser-support'),
    description: 'Web の機能のブラウザ対応を追う。',
    icon: <ShieldCheckIcon size="md" />,
    external: false,
  },
  {
    label: 'Black Hole',
    path: href('/black-hole'),
    description: 'サイトの文字を曲げて飲み込む。',
    icon: <BlackHoleIcon size="md" />,
    external: false,
  },
] as const;

export const isInLab = (
  pathname: string,
  currentOf: (pathname: string, path: string) => unknown,
): boolean => LAB.some(({ path }) => currentOf(pathname, path) !== undefined);
