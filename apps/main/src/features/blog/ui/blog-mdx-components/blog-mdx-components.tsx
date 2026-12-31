import { Alert } from '@k8ordo/ui';
import type { MDXComponents } from 'mdx/types';
import type { ReactNode } from 'react';

import { ErrorBoundary } from '@/components/site/error-boundary/error-boundary';
import { CodeDemo } from '@/features/blog/ui/code-demo/code-demo';
import { FloatImage, Image } from '@/features/blog/ui/image/image';
import { LinkCard } from '@/features/blog/ui/link-card/link-card';
import { Video } from '@/features/blog/ui/video/video';
import { BrowserSupportStatus } from '@/features/browser-support/ui/browser-support-status/browser-support-status';

// 動く例（@repo/code-highlight が demo のメタを書いたコードブロックを包む code-demo）は、
// 記事の slug で例の URL を組むので、記事ごとに表を作る
export const blogMdxComponents = (slug: string): MDXComponents => ({
  Alert,
  BrowserSupportStatus: (props: { featureId: string }) => (
    <ErrorBoundary>
      <BrowserSupportStatus {...props} />
    </ErrorBoundary>
  ),
  FloatImage,
  Image,
  LinkCard,
  Video,
  'code-demo': ({
    name,
    allow,
    children,
  }: {
    name: string;
    allow?: string;
    children?: ReactNode;
  }) => (
    <ErrorBoundary fallback={children}>
      <CodeDemo allow={allow} name={name} slug={slug}>
        {children}
      </CodeDemo>
    </ErrorBoundary>
  ),
});
