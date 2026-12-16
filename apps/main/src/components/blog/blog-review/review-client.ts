import {
  parseReview,
  REVIEW_API_PATH,
  REVIEW_UPDATE_EVENT,
} from '@/features/blog-review/interface/review';
import type {
  Review,
  ReviewTarget,
} from '@/features/blog-review/interface/review';

export type ReviewSnapshot = {
  review: Review | null;
  error: string | null;
};

export type ReviewClient = {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => ReviewSnapshot;
  open: (target: ReviewTarget, text: string) => Promise<boolean>;
  addMessage: (threadId: string, text: string) => Promise<boolean>;
  remove: (threadId: string) => Promise<boolean>;
  confirm: (threadIds: readonly string[]) => Promise<boolean>;
};

export const INITIAL_SNAPSHOT: ReviewSnapshot = { review: null, error: null };

const messageOf = async (response: Response): Promise<string> => {
  const body: unknown = await response.json().catch(() => null);
  return typeof body === 'object' &&
    body !== null &&
    'error' in body &&
    typeof body.error === 'string'
    ? body.error
    : `レビューの口が ${response.status} を返しました`;
};

export const createReviewClient = (slug: string): ReviewClient => {
  const base = `${REVIEW_API_PATH}/${slug}`;
  const listeners = new Set<() => void>();
  let snapshot = INITIAL_SNAPSHOT;

  const settle = (next: Partial<ReviewSnapshot>): void => {
    snapshot = { ...snapshot, ...next };
    for (const listener of listeners) {
      listener();
    }
  };

  const request = async (
    path: string,
    init?: RequestInit,
  ): Promise<boolean> => {
    try {
      const response = await fetch(`${base}${path}`, {
        ...init,
        headers: { 'Content-Type': 'application/json' },
      });
      if (!response.ok) {
        settle({ error: await messageOf(response) });
        return false;
      }
      const body: unknown = await response.json();
      settle({ review: parseReview(body), error: null });
      return true;
    } catch (error) {
      settle({
        error: error instanceof Error ? error.message : String(error),
      });
      return false;
    }
  };

  const reload = (): void => {
    if (document.visibilityState === 'visible') {
      void request('');
    }
  };

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      if (listeners.size === 1) {
        reload();
        window.addEventListener('focus', reload);
        document.addEventListener('visibilitychange', reload);
        import.meta.hot?.on(REVIEW_UPDATE_EVENT, reload);
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          window.removeEventListener('focus', reload);
          document.removeEventListener('visibilitychange', reload);
          import.meta.hot?.off(REVIEW_UPDATE_EVENT, reload);
        }
      };
    },
    getSnapshot: () => snapshot,
    open: (target, text) =>
      request('/threads', {
        method: 'POST',
        body: JSON.stringify({ target, text }),
      }),
    addMessage: (threadId, text) =>
      request(`/threads/${threadId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      }),
    remove: (threadId) => request(`/threads/${threadId}`, { method: 'DELETE' }),
    confirm: (threadIds) =>
      request('/confirm', {
        method: 'POST',
        body: JSON.stringify({ threadIds }),
      }),
  };
};
