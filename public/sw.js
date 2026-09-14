// Service Worker for notifications only — NO caching (cache handled by Vite + vercel.json)

// Activating Service Worker
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => caches.delete(cacheName))
      );
    }).then(() => {
      return self.clients.claim();
    })
  );
});

// Receiving messages from the main application
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'NOTIFICATION_REQUEST') {
    const { title, body, icon, tag } = event.data.payload;

    self.registration.showNotification(title, {
      body: body,
      icon: icon || '/logo.png',
      badge: '/logo.png',
      tag: tag || 'masarx-notification',
      requireInteraction: false,
      silent: false,
      actions: [
        {
          action: 'view',
          title: 'View'
        },
        {
          action: 'close',
          title: 'Close'
        }
      ]
    });
  }

  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Handling notification clicks
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'close') {
    return;
  }

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      const url = event.action === 'view' ? '/' : '/';

      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url === url && 'focus' in client) {
          return client.focus();
        }
      }

      if (clients.openWindow) {
        return clients.openWindow(url);
      }
    })
  );
});

// Handling closed notifications
self.addEventListener('notificationclose', (event) => {
  console.log('Notification closed.', event);
});

// Registering notification subscriptions (for future use with FCM or other notification services)
self.addEventListener('push', (event) => {
  if (event.data) {
    const data = event.data.json();

    const options = {
      body: data.body || 'New notification from Masar X',
      icon: data.icon || '/logo.png',
      badge: '/logo.png',
      tag: data.tag || 'masarx-push',
      requireInteraction: data.requireInteraction || false,
      data: data.data || {},
      actions: [
        {
          action: 'view',
          title: 'View'
        },
        {
          action: 'close',
          title: 'Close'
        }
      ]
    };

    event.waitUntil(
      self.registration.showNotification(data.title || 'Masar X', options)
    );
  }
});

// Background processing for notifications (background sync)
self.addEventListener('sync', (event) => {
  if (event.tag === 'background-notification') {
    event.waitUntil(sendBackgroundNotification());
  }
});

async function sendBackgroundNotification() {
  try {
    console.log('Background notification sent');
  } catch (error) {
    console.error('Background notification failed:', error);
  }
}
