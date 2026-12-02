export function notificationTarget(data: Record<string, string> | undefined): string {
  const type = data?.type,
    event = data?.eventId ? encodeURIComponent(data.eventId) : undefined;
  const registration = data?.registrationId
    ? `#registration-${encodeURIComponent(data.registrationId)}`
    : '';
  if (type === 'admin_registration_message' || type === 'admin_registration_attention') {
    const path = event
      ? `/events/${event}/${type === 'admin_registration_message' ? 'messages' : 'registrations'}${registration}`
      : '/dashboard';
    return `/admin?target=${encodeURIComponent(path)}`;
  }
  if (type === 'admin_photo_album_reminder' && event)
    return `/admin?target=${encodeURIComponent(`/events/${event}`)}`;
  if (type === 'announcement') {
    const query = [
      event ? `eventId=${event}` : '',
      data?.announcementId ? `announcementId=${encodeURIComponent(data.announcementId)}` : '',
    ]
      .filter(Boolean)
      .join('&');
    return `/announcements${query ? `?${query}` : ''}`;
  }
  if ((type === 'registration_confirmed' || type === 'event_reminder') && event) return `/tickets?focusEventId=${event}`;
  if (type === 'registration_message' && event) return `/messages?eventId=${event}${data?.registrationId ? `&registrationId=${encodeURIComponent(data.registrationId)}` : ''}`;
  if (type === 'payment' && event) return `/events/${event}/register`;
  if (type === 'role_assigned' && !event) return '/admin';
  if (event) return `/events/${event}`;
  return '/notifications';
}
