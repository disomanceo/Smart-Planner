self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; }
  catch { payload = { body: event.data ? event.data.text() : '' }; }
  const title = payload.title || 'Ceo Planner';
  const options = {
    body: payload.body || 'มีการแจ้งเตือนกิจกรรมใหม่',
    icon: '/ceo-planner-avatar.webp',
    badge: '/ceo-planner-icon.svg',
    tag: payload.tag || 'ceo-planner-push',
    renotify: true,
    data: { url: payload.url || '/', ...(payload.data || {}) }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data && event.notification.data.url || '/', self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windowClients => {
    for (const client of windowClients) {
      if ('focus' in client) {
        client.focus();
        if ('navigate' in client) client.navigate(target);
        return;
      }
    }
    return self.clients.openWindow(target);
  }));
});
