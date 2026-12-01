'use client';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { useEvent } from '@/hooks/useEvent';
import { useEventMutations } from '@/hooks/useEventMutations';
import { Button } from '@/components/ui/Button';
import { fetchEventAdminRoles } from '@/hooks/useEventAdminRoles';
import { functionsClient } from '@/services/functionsClient';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { hasEventPermission } from '@/lib/permissions';

export function EventNavigation({ eventId, actions }: { eventId: string; actions?: ReactNode }) {
  const { access } = useAdminAuth();
  const pathname = usePathname();
  const { data: event } = useEvent(eventId);
  const { setEventStatus } = useEventMutations();
  const [publishError, setPublishError] = useState('');
  const queryClient = useQueryClient();
  const canViewStaff = hasEventPermission(access, eventId, 'staff.view');
  useEffect(() => {
    if (!canViewStaff || pathname === `/events/${eventId}/staff`) return;
    void queryClient.prefetchQuery({
      queryKey: ['admin', 'eventRoles', eventId],
      queryFn: () => fetchEventAdminRoles(eventId),
      staleTime: 5 * 60_000,
    });
    void queryClient.prefetchQuery({
      queryKey: ['admin', 'members', eventId],
      queryFn: () => functionsClient.members.list(eventId),
      staleTime: 5 * 60_000,
    });
  }, [canViewStaff, eventId, pathname, queryClient]);
  const items = [
    {
      label: 'Event details',
      path: '',
      allowed: hasEventPermission(access, eventId, 'events.view'),
    },
    {
      label: 'Registrations',
      path: '/registrations',
      allowed: hasEventPermission(access, eventId, 'registrations.view'),
    },
    {
      label: 'Messages',
      path: '/messages',
      allowed:
        hasEventPermission(access, eventId, 'registrations.view') &&
        hasEventPermission(access, eventId, 'registrations.manage'),
    },
    { label: 'Staff', path: '/staff', allowed: canViewStaff },
  ];
  const visibleItems = items.filter(item => item.allowed);
  const tabWidths: Record<string, number> = { '': 0.8, '/registrations': 1.4, '/messages': 1.1, '/staff': 0.65 };
  return (
    <nav
      aria-label="Event sections"
      className="mb-5 border-b border-border"
    >
      {event?.status === 'draft' && pathname !== `/events/${eventId}` ? <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-accent/40 bg-accentSoft px-3 py-2">
        <span className="inline-flex items-center gap-2 text-base font-semibold text-accentStrong"><span className="h-2.5 w-2.5 rounded-full bg-accent" />Draft</span>
        {hasEventPermission(access, eventId, 'events.publish') ? <Button loading={setEventStatus.isPending} onClick={() => { setPublishError(''); void setEventStatus.mutateAsync({ eventId, status: 'published' }).catch(error => setPublishError(error instanceof Error ? error.message : 'Could not publish.')); }}>Publish event</Button> : null}
      </div> : null}
      {publishError ? <p role="alert" className="mb-3 text-error">{publishError}</p> : null}
      <div className="grid sm:flex" style={{ gridTemplateColumns: visibleItems.map(item => `${tabWidths[item.path]}fr`).join(' ') }}>
      {visibleItems
        .map((item) => {
          const href = `/events/${eventId}${item.path}`;
          return (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? 'page' : undefined}
              className={`inline-flex min-h-12 items-center justify-center whitespace-nowrap border-b-2 px-0 text-sm font-semibold sm:px-4 ${pathname === href ? 'border-brand text-brand' : 'border-transparent text-muted hover:bg-surfaceMuted'}`}
              aria-label={item.label}
            >
              {item.path === '' ? 'Details' : item.label}
            </Link>
          );
        })}
      </div>
      {actions ? <div className="flex flex-wrap items-center justify-between gap-3 py-3">{actions}</div> : null}
    </nav>
  );
}
