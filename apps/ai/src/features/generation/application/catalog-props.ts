import { catalog } from '@k8ordo/ui/catalog';
import type { CatalogName } from '@k8ordo/ui/catalog';
import type { z } from 'zod';

// json-render は、中身の無い state の path を読んだ prop に null を書く。catalog の省ける prop は
// null を受けないので、確かめる前と描く前に、入れ子まで null のキーを落とす
export const withoutNulls = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(withoutNulls);
  }
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).flatMap(([key, entry]) =>
        entry === null ? [] : [[key, withoutNulls(entry)]],
      ),
    );
  }
  return value;
};

/**
 * json-render が解いた props を、catalog の描画が受け取る props にする。catalog のスキーマを通らなければ null。
 * bound は state に結んだ prop の名前。その値は描画に value として別に渡すので、返す props から外し、スキーマでも確かめない。
 * 値を決めるのは、spec の state の初期値と setState（どちらもモデルが書く）、それに閲覧者の入力。
 * このうち初期値だけは、最初に描かれる欄に限って、生成のときに validateGeneratedSpec が確かめている。
 */
export const parseCatalogProps = (
  name: CatalogName,
  props: Readonly<Record<string, unknown>>,
  bound?: string,
): Record<string, unknown> | null => {
  const schema: z.ZodObject = catalog[name].props;
  const parsed = schema.safeParse(
    withoutNulls(
      Object.fromEntries(
        Object.entries(props).filter(([key]) => key !== bound),
      ),
    ),
  );
  return parsed.success ? parsed.data : null;
};
