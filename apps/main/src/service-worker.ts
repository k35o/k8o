/// <reference lib="webworker" />
// oxlint-disable-next-line unicorn/require-module-specifiers -- import が無いので、これが無いと TypeScript が script と読み、self がページの型になる
export {};
declare const self: ServiceWorkerGlobalScope;

const readPayload = (event: PushEvent): unknown => {
  try {
    return event.data?.json();
  } catch {
    // 不正な JSON でも通知を黙って落とさず、既定の題で出す
    return undefined;
  }
};

const textOf = (
  data: unknown,
  key: 'title' | 'body' | 'url',
): string | undefined => {
  if (typeof data !== 'object' || data === null) return undefined;
  const value: unknown = Reflect.get(data, key);
  return typeof value === 'string' ? value : undefined;
};

self.addEventListener('push', (event) => {
  const payload = readPayload(event);

  event.waitUntil(
    self.registration.showNotification(textOf(payload, 'title') ?? 'k8o', {
      body: textOf(payload, 'body') ?? '',
      icon: '/icon-192.png',
      badge: '/badge-72.png',
      data: { url: textOf(payload, 'url') },
    }),
  );
});

// openWindow で開いてよいホスト（任意 URL へのオープンリダイレクトを防ぐ）
const ALLOWED_OPEN_HOSTS = new Set(['k8o.me', 'www.k8o.me']);

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const url = textOf(event.notification.data, 'url');
  if (url === undefined) return;

  const target = URL.parse(url, self.location.origin);
  if (target === null) return;

  const isAllowed =
    target.protocol === 'https:' &&
    (target.origin === self.location.origin ||
      ALLOWED_OPEN_HOSTS.has(target.hostname));
  if (isAllowed) {
    event.waitUntil(self.clients.openWindow(target.href));
  }
});
