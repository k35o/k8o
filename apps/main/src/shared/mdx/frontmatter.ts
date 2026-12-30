import { readFile } from 'node:fs/promises';

import { field } from '@k8ordo/field';
import { parse } from '@k8ordo/field/standard';
import type { OutputOf } from '@k8ordo/field/standard';
import { dateInJapan } from '@repo/date';
import { parse as parseYaml } from 'yaml';

const frontmatterField = field.object({
  title: field.string(),
  description: field.nullable(field.string()),
  createdAt: field.string(),
  updatedAt: field.string(),
  featureIds: field.optional(field.list(field.string())),
  cover: field.optional(
    field.object({
      lang: field.optional(field.string()),
      code: field.optional(field.string()),
      image: field.optional(field.enum(['cover.png'])),
    }),
  ),
});

type RawFrontmatter = OutputOf<typeof frontmatterField>;

// OG の画像と一覧のカードに出すもの。画像は記事の _images/cover.png
export type Cover =
  | { kind: 'code'; lang: string; code: string }
  | { kind: 'image' };

export type Frontmatter = Omit<RawFrontmatter, 'cover'> & {
  cover: Cover | null;
};

const FRONTMATTER = /^---\r?\n(?<yaml>[\s\S]*?)\r?\n---(?:\r?\n|$)/u;

export const getFrontmatter = async (path: string): Promise<Frontmatter> => {
  const yaml = FRONTMATTER.exec(await readFile(path, 'utf8'))?.groups?.['yaml'];
  const frontmatter = parse(frontmatterField, parseYaml(yaml ?? ''));
  if (
    !frontmatter.success ||
    !isDateString(frontmatter.value.createdAt) ||
    !isDateString(frontmatter.value.updatedAt)
  ) {
    throw new Error(`Invalid frontmatter in ${path}`);
  }
  const cover = toCover(frontmatter.value.cover);
  if (cover === undefined) {
    throw new Error(
      `Invalid frontmatter in ${path}: cover には、code と lang の組か image のどちらか1つを書く`,
    );
  }
  return { ...frontmatter.value, cover };
};

// 一覧系がファイル欠損だけをスキップ対象にできるよう、ENOENTのみnullに写し、
// frontmatter不正など他のエラーはそのまま投げ分ける。
export const findFrontmatter = async (
  path: string,
): Promise<Frontmatter | null> => {
  try {
    return await getFrontmatter(path);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
};

// code と image のどちらか1つに決まらない cover は undefined
const toCover = (cover: RawFrontmatter['cover']): Cover | null | undefined => {
  if (cover === undefined) {
    return null;
  }
  const { lang, code, image } = cover;
  if (image !== undefined) {
    return lang === undefined && code === undefined
      ? { kind: 'image' }
      : undefined;
  }
  return lang === undefined || code === undefined
    ? undefined
    : { kind: 'code', lang, code: code.trimEnd() };
};

const isDateString = (value: string): boolean => {
  try {
    dateInJapan(value);
    return true;
  } catch {
    return false;
  }
};
