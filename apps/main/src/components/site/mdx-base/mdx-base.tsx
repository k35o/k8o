import { Anchor, Code } from '@k8ordo/ui';
import { LinkIcon } from '@k8ordo/ui/icons';
import type { MDXComponents, MDXContent } from 'mdx/types';
import type { ComponentProps, FC, PropsWithChildren } from 'react';

import { CodeBlock } from '@/components/site/code-block/code-block';
import { CodeGroup } from '@/components/site/code-block/code-group';
import { ErrorBoundary } from '@/components/site/error-boundary/error-boundary';
import { cn } from '@/shared/class-name/cn';
import { isInternalRoute } from '@/shared/url/is-internal-route';

import '@repo/code-highlight/styles.css';
import '@repo/mdx-preset/math.css';
import codeBlockStyles from '../code-block/code-block.module.css';
import styles from './mdx-base.module.css';

type HeadingLevel = 'h3' | 'h4' | 'h5' | 'h6';

const headingLevelClass: Record<HeadingLevel, string> = {
  h3: styles.h3,
  h4: styles.h4,
  h5: styles.h5,
  h6: styles.h6,
};

type HeadingProps = PropsWithChildren<{ id?: string }>;

// id は @repo/mdx-preset の remark プラグインが、見出しの文字から付ける。文字の無い見出しには付かない
const LinkHeading: FC<HeadingProps & { type: HeadingLevel }> = ({
  type,
  id,
  children,
}) => {
  const Comp = type;

  return (
    <Comp className={cn(styles.heading, headingLevelClass[type])} id={id}>
      {id !== undefined && (
        <a
          aria-hidden="true"
          className={styles.anchor}
          href={`#${encodeURIComponent(id)}`}
          tabIndex={-1}
        >
          <span className={styles.anchorIcon}>
            <LinkIcon size={type === 'h3' ? 'md' : 'sm'} />
          </span>
        </a>
      )}
      {children}
    </Comp>
  );
};

const mdxBaseComponents: MDXComponents = {
  h1: () => null,
  h2: (props: HeadingProps) => <LinkHeading {...props} type="h3" />,
  h3: (props: HeadingProps) => <LinkHeading {...props} type="h4" />,
  h4: (props: HeadingProps) => <LinkHeading {...props} type="h5" />,
  h5: (props: HeadingProps) => <LinkHeading {...props} type="h6" />,
  a: ({ href, children }: PropsWithChildren<{ href: string }>) =>
    href ? (
      isInternalRoute(href) ? (
        <Anchor
          href={href}
          // 既定の描き方は kind を a の属性に残すので、内部のリンクは href と class だけを書く
          renderAnchor={({ className, children: anchorChildren }) => (
            <a className={className} href={href}>
              {anchorChildren}
            </a>
          )}
        >
          {children}
        </Anchor>
      ) : (
        <Anchor href={href} openInNewTab>
          {children}
        </Anchor>
      )
    ) : (
      <p>{children}</p>
    ),
  p: ({ children }) => <p className={styles.paragraph}>{children}</p>,
  code: ({ children, ...props }) => {
    if (typeof children === 'string') {
      return <Code previewColors>{children}</Code>;
    }
    return (
      <code {...props} className={styles.code}>
        {children}
      </code>
    );
  },
  pre: (props: ComponentProps<'pre'>) => (
    <ErrorBoundary
      fallback={
        <pre
          {...props}
          className={cn('writing-h', codeBlockStyles.root, props.className)}
        />
      }
    >
      <CodeBlock {...props} />
    </ErrorBoundary>
  ),
  'code-group': ({ children }: PropsWithChildren) => (
    <ErrorBoundary fallback={children}>
      <CodeGroup>{children}</CodeGroup>
    </ErrorBoundary>
  ),
  li: ({ children }) => <li className={styles.listItem}>{children}</li>,
  ul: ({ children }) => <ul className={styles.unorderedList}>{children}</ul>,
  ol: ({ children }) => <ol className={styles.orderedList}>{children}</ol>,
  blockquote: ({ children }) => (
    <blockquote className={styles.blockquote}>{children}</blockquote>
  ),
};

// plugin-rsc は、CSS を import するモジュールが export する大文字の関数の部品にだけ、その CSS を
// 載せる包みを付ける。部品の表を export して呼ぶ側で描くと、この CSS が dev のページに載らない
export const MdxContent: FC<{
  Content: MDXContent;
  components: MDXComponents;
}> = ({ Content, components }) => (
  <Content components={{ ...mdxBaseComponents, ...components }} />
);
