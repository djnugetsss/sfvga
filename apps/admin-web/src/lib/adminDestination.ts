/** Accept only internal admin destinations; access is still checked by guards and the server. */
export function safeAdminDestination(value: string | null): string {
  if (!value || value.includes('\\') || value.startsWith('//')) return '/dashboard';
  if (
    /^\/events\/[^/?#]+(?:\/(?:messages|registrations|staff))?(?:#registration-[^#/?]+)?$/.test(
      value,
    )
  )
    return value;
  return value === '/roles' || value === '/dashboard' ? value : '/dashboard';
}
