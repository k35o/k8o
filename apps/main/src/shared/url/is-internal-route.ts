export const isInternalRoute = (href: string): href is `/${string}` =>
  !href.startsWith('http');
