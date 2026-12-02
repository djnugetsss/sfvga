import { useQuery, useQueryClient } from '@tanstack/react-query';
import { functionsClient, type AdminMemberSummary } from '@/services/functionsClient';

import { useAdminAuth } from '@/hooks/useAdminAuth';
import { hasCapability, hasEventPermission } from '@/lib/permissions';

export type Member = AdminMemberSummary;

/** The full member/user directory, sorted by display name. Admin-only read. */
export function useMembers(eventId?: string, enabled = true) {
  const client = useQueryClient();
  const { access } = useAdminAuth();
  const mayReuseDirectory = Boolean(eventId && hasCapability(access, 'members') && hasEventPermission(access, eventId, 'staff.assign'));
  return useQuery({
    queryKey: ['admin', 'members', eventId ?? 'organization'],
    queryFn: () => functionsClient.members.list(eventId),
    enabled,
    // Only a viewer already authorized for both directories can reuse contact data.
    // The scoped request still runs and replaces this placeholder with fresh results.
    placeholderData: mayReuseDirectory ? () => client.getQueryData<Member[]>(['admin', 'members', 'organization']) : undefined,
    staleTime: 5 * 60_000,
  });
}

export function useMemberCount(enabled = true) {
  return useQuery({
    queryKey: ['admin', 'memberCount'],
    queryFn: () => functionsClient.members.count(),
    enabled,
    staleTime: 5 * 60_000,
  });
}
