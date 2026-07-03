// Service Worker for handling notifications and PWA

// Installing Service Worker
self.addEventListener('install', (event) => {
  console.log('Service Worker installing.');
  event.waitUntil(
    caches.open('masarx-v2').then((cache) => {
      // Use addAll with only essential files that should exist
      // Handle failures gracefully - don't block SW installation
      const essentialFiles = [
        '/',
        '/index.html',
        '/manifest.json',
        '/logo.png'
      ];

      // Try to cache essential files, but don't fail if some are missing
      return Promise.allSettled(
        essentialFiles.map(file =>
          cache.add(file).catch(err => {
            console.warn(`Failed to cache ${file}:`, err.message);
            return null;
          })
        )
      );
    })
  );
  self.skipWaiting();
});

// Activating Service Worker
self.addEventListener('activate', (event) => {
  console.log('Service Worker activating.');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== 'masarx-v2') {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      return self.clients.claim();
    })
  );
});

// Cache Strategy for performance optimization
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Skip API calls - let them go to the network
  if (url.pathname.startsWith('/api/') ||
    url.hostname.includes('supabase') ||
    event.request.method !== 'GET') {
    return;
  }

  // Skip development resources
  if (
    url.pathname.includes('node_modules') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.includes('hot-update') ||
    url.search.includes('t=') // Timestamp for HMR
  ) {
    return;
  }

  // Stale-while-revalidate strategy for pages and static assets
  event.respondWith(
    caches.match(event.request)
      .then((cachedResponse) => {
        const fetchPromise = fetch(event.request)
          .then((networkResponse) => {
            // Cache successful responses
            if (networkResponse && networkResponse.ok) {
              const responseClone = networkResponse.clone();
              caches.open('masarx-v2').then((cache) => {
                cache.put(event.request, responseClone).catch(() => {
                  // Ignore cache put failures
                });
              }).catch(() => {
                // Ignore cache open failures
              });
            }
            return networkResponse;
          })
          .catch((error) => {
            // Network request failed, return cached response if available
            console.warn('Fetch failed for:', event.request.url, error.message);
            if (cachedResponse) {
              return cachedResponse;
            }
            // If no cached response and it's a document, return cached homepage
            if (event.request.destination === 'document') {
              return caches.match('/');
            }
            // For other resources, return undefined to let browser handle
            return undefined;
          });

        // Return cached version immediately if available, otherwise wait for network
        return cachedResponse || fetchPromise;
      })
      .catch((error) => {
        console.warn('Cache match failed:', error.message);
        // Offline fallback
        if (event.request.destination === 'document') {
          return caches.match('/');
        }
        return undefined;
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
  console.log('Notification click received.');

  event.notification.close();

  if (event.action === 'close') {
    return;
  }

  // Open the app or navigate to a specific page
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
  console.log('Push message received.');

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
  console.log('Background sync triggered:', event.tag);

  if (event.tag === 'background-notification') {
    event.waitUntil(sendBackgroundNotification());
  }
});

async function sendBackgroundNotification() {
  try {
    // Here you can add logic for sending background notifications
    console.log('Background notification sent');
  } catch (error) {
    console.error('Background notification failed:', error);
  }
}
