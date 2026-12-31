import { field } from '@k8ordo/field';
import { definePageState } from '@k8ordo/state';

export const blogListState = definePageState('blog', {
  url: { q: field.string() },
});
