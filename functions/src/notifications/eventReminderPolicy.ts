/** Compare local calendar dates, rather than 24-hour durations (including DST changes). */
export function eventReminderDays(start: Date, now: Date): 1 | 3 | null {
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(now.getTime()) || start <= now) return null;
  const calendarDay = (date: Date) => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles', year: 'numeric', month: 'numeric', day: 'numeric',
    }).formatToParts(date);
    const value = (key: string) => Number(parts.find(part => part.type === key)?.value);
    return Date.UTC(value('year'), value('month') - 1, value('day'));
  };
  const days = (calendarDay(start) - calendarDay(now)) / 86400000;
  return days === 1 || days === 3 ? days : null;
}

export function reminderRegistrationEligible(reg: Record<string, unknown>, eligible: boolean) {
  return eligible && reg.accountDeleted !== true &&
    !['started', 'expired', 'cancelled'].includes(String(reg.signupStatus)) &&
    ['paid', 'free'].includes(String(reg.paymentStatus));
}
