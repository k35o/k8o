import { ChromeIcon } from '@/components/site/brand-icons/chrome-icon';
import { EdgeIcon } from '@/components/site/brand-icons/edge-icon';
import { FirefoxIcon } from '@/components/site/brand-icons/firefox-icon';
import { SafariIcon } from '@/components/site/brand-icons/safari-icon';

export const FAMILY_ICON: Record<string, typeof ChromeIcon> = {
  Chrome: ChromeIcon,
  Edge: EdgeIcon,
  Firefox: FirefoxIcon,
  Safari: SafariIcon,
};
