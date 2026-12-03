import type { Event, Registration } from '@sfvga/shared-types';
import { toDate } from './dateFormat';

export function paymentDeadline(event: Event): number {
  return Math.min(
    toDate(event.registrationDeadline)?.getTime() ?? Infinity,
    toDate(event.endAt)?.getTime() ?? Infinity,
  );
}
export function paymentActionOpen(event: Event, now: number, registration?: Registration): boolean {
  if (registration?.signupStatus === 'expired' || registration?.signupStatus === 'cancelled') return false;
  return (
    event.status === 'published' &&
    (now < paymentDeadline(event) ||
      (toDate(registration?.correctionExpiresAt)?.getTime() ?? 0) > now)
  );
}
export function formatPacificDate(value: number): string {
  return Number.isFinite(value)
    ? new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Los_Angeles',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZoneName: 'short',
      }).format(new Date(value))
    : 'the registration deadline';
}

export function paymentRequestId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
