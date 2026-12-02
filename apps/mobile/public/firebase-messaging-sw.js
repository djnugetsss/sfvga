/* Resolve notification taps within this installation’s origin, never a hard-coded old site. */
function notificationTarget(data) {
  const type = data?.type, event = data?.eventId ? encodeURIComponent(data.eventId) : undefined;
  const registration = data?.registrationId ? `#registration-${encodeURIComponent(data.registrationId)}` : '';
  if (type === 'admin_registration_message' || type === 'admin_registration_attention') {
    const path = event ? `/events/${event}/${type === 'admin_registration_message' ? 'messages' : 'registrations'}${registration}` : '/dashboard';
    return `/admin?target=${encodeURIComponent(path)}`;
  }
  if (type === 'admin_photo_album_reminder' && event) return `/admin?target=${encodeURIComponent(`/events/${event}`)}`;
  if (type === 'announcement') {
    const query = [event ? `eventId=${event}` : '', data?.announcementId ? `announcementId=${encodeURIComponent(data.announcementId)}` : ''].filter(Boolean).join('&');
    return `/announcements${query ? `?${query}` : ''}`;
  }
  if ((type === 'registration_confirmed' || type === 'event_reminder') && event) return `/tickets?focusEventId=${event}`;
  if (type === 'registration_message' && event) return `/messages?eventId=${event}${data?.registrationId ? `&registrationId=${encodeURIComponent(data.registrationId)}` : ''}`;
  if (type === 'payment' && event) return `/events/${event}/register`;
  if (type === 'role_assigned' && !event) return '/admin';
  if (event) return `/events/${event}`;
  return '/notifications';
}

self.addEventListener('notificationclick', function (event) {
  event.stopImmediatePropagation();
  event.notification.close();
  var data = event.notification.data?.FCM_MSG?.data || event.notification.data || {};
  var url = new URL(notificationTarget(data), self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async function (windows) {
    for (var client of windows) {
      if (new URL(client.url).origin === self.location.origin) {
        // Wake a background app before waiting for its navigation acknowledgement.
        await client.focus();
        // Old tabs may not have the in-app listener yet. Fall back only if unacknowledged.
        var received = await new Promise(function (resolve) {
          var channel = new MessageChannel();
          var timeout = setTimeout(function () { channel.port1.close(); resolve(false); }, 1200);
          channel.port1.onmessage = function () { clearTimeout(timeout); channel.port1.close(); resolve(true); };
          client.postMessage({ type: 'sfvga-notification-open', data: data }, [channel.port2]);
        });
        if (!received) await client.navigate(url);
        return client;
      }
    }
    return self.clients.openWindow(url);
  }));
});

/* global firebase */
// The public Firebase client configuration is generated from environment
// variables at build time. No project key is stored in this source file.
try {
  importScripts('/firebase-messaging-config.js');
} catch {
  // Local previews do not configure web push.
}

if (self.SFVGA_FIREBASE_CONFIG) {
  importScripts('https://www.gstatic.com/firebasejs/11.0.2/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/11.0.2/firebase-messaging-compat.js');
  firebase.initializeApp(self.SFVGA_FIREBASE_CONFIG);
  firebase.messaging();
}
