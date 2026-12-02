import React from 'react';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useMembers } from '@/hooks/useMembers';
import { functionsClient } from '@/services/functionsClient';
let mockAccess: any = { isSuperAdmin: true };
jest.mock('@/hooks/useAdminAuth', () => ({ useAdminAuth: () => ({ access: mockAccess }) }));
jest.mock('@/services/functionsClient', () => ({ functionsClient: { members: { list: jest.fn() } } }));
const member = { uid: 'one', displayName: 'Member One', phone: 'test-only', organizationRoleId: null, isSuperAdmin: false };
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['admin', 'members', 'organization'], [member]);
  const hook = renderHook(() => { const query = useMembers('event'); return { data: query.data, placeholder: query.isPlaceholderData }; }, { wrapper: ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
  return { client, ...hook };
}
it('shows an authorized directory immediately but still fetches fresh event-scoped choices', async () => {
  mockAccess = { isSuperAdmin: true };
  let finish!: (value: any) => void;
  jest.mocked(functionsClient.members.list).mockReturnValue(new Promise(resolve => { finish = resolve; }));
  const { client, result } = setup();
  expect(result.current.data).toEqual([member]);
  expect(result.current.placeholder).toBe(true);
  expect(functionsClient.members.list).toHaveBeenCalledWith('event');
  await act(async () => finish([{ ...member, displayName: 'Updated Name' }]));
  await waitFor(() => expect(result.current.data?.[0].displayName).toBe('Updated Name'));
  expect(result.current.placeholder).toBe(false);
  client.clear();
});
it('never borrows the full directory for an event-view-only viewer', () => {
  mockAccess = { isSuperAdmin: false, organizationRole: null, eventAccess: [{ eventId: 'event', permissions: ['staff.view'] }] };
  jest.mocked(functionsClient.members.list).mockReturnValue(new Promise(() => {}));
  const { client, result } = setup();
  expect(result.current.data).toBeUndefined();
  expect(result.current.placeholder).toBe(false);
  client.clear();
});
