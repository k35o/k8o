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
});

export type Frontmatter = OutputOf<typeof frontmatterField>;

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
  return frontmatter.value;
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

const isDateString = (value: string): boolean => {
  try {
    dateInJapan(value);
    return true;
  } catch {
    return false;
  }
};
