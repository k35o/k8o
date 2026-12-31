import type { Paths } from '@k8ordo/framework';

import { getTalkDecks } from '@/features/talks/interface/queries';

const paths: Paths<'/talks/:slug'> = async () =>
  (await getTalkDecks()).map(({ deckSlug }) => deckSlug);

export default paths;
