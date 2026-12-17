import { field } from '@k8ordo/field';
import { definePageState } from '@k8ordo/state';

export const readingListState = definePageState('reading-list', {
  url: { q: field.string() },
});
