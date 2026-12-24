// @k8ordo/field の pattern に渡す。全体に一致する v フラグの正規表現として読まれるので、- を逃がす
export const BLOG_SLUG_PATTERN = String.raw`[a-z0-9\-]+`;
