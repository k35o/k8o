import Link from 'next/link';
import type {
  ComponentProps,
  MouseEventHandler,
  ReactNode,
  TouchEventHandler,
} from 'react';

type Handlers = {
  onClick?: MouseEventHandler<HTMLAnchorElement> | undefined;
  onMouseEnter?: MouseEventHandler<HTMLAnchorElement> | undefined;
  onTouchStart?: TouchEventHandler<HTMLAnchorElement> | undefined;
};

type AnchorLinkProps<T extends string> = Omit<
  ComponentProps<typeof Link<T>>,
  keyof Handlers
> &
  Handlers;

/** @k8ordo/ui の `renderAnchor` が渡す `<a>` の属性を、Next の `Link` で描く。 */
// Next の Link は onClick・onMouseEnter・onTouchStart に undefined を受けない型で、renderAnchor が渡す
// 属性はそれを含む（exactOptionalPropertyTypes）。無いものは渡さない
export const AnchorLink = <T extends string>({
  onClick,
  onMouseEnter,
  onTouchStart,
  ...props
}: AnchorLinkProps<T>): ReactNode => (
  <Link
    {...props}
    {...(onClick === undefined ? {} : { onClick })}
    {...(onMouseEnter === undefined ? {} : { onMouseEnter })}
    {...(onTouchStart === undefined ? {} : { onTouchStart })}
  />
);
