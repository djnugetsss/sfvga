import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getDocs, onSnapshot } from 'firebase/firestore';
import { useEvents } from '@/hooks/useEvents';

jest.mock('@/services/firebase', () => ({ getFirestoreDb: jest.fn(() => ({})) }));
let mockAccess: any = {isSuperAdmin:true};
jest.mock('@/hooks/useAdminAuth', () => ({ useAdminAuth: () => ({access: mockAccess}) }));
jest.mock('firebase/firestore', () => ({
  collection: jest.fn((_db, path) => path),
  where:jest.fn((...values) => ({where:values})),
  documentId:jest.fn(()=>'__name__'),
  orderBy: jest.fn(),
  query: jest.fn((collection,...constraints)=>({collection,constraints})),
  getDocs: jest.fn(),
  onSnapshot: jest.fn(),
}));

const readEvents = getDocs as jest.Mock;
const listen = onSnapshot as jest.Mock;
const eventDoc = (status: string) => ({ id: 'event', data: () => ({ title: 'Festival', status }) });

it('updates an event status from the live snapshot without a second full fetch', async () => {
  readEvents.mockResolvedValue({ docs: [eventDoc('draft')] });
  let receive!: (snapshot: { docs: ReturnType<typeof eventDoc>[] }) => void;
  listen.mockImplementation((_query, callback) => {
    receive = callback;
    return jest.fn();
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { result } = renderHook(() => useEvents(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  await waitFor(() => expect(result.current.data?.[0]?.status).toBe('draft'));
  act(() => receive({ docs: [eventDoc('published')] }));
  await waitFor(() => expect(result.current.data?.[0]?.status).toBe('published'));
  expect(readEvents).toHaveBeenCalledTimes(1);
});

it('restricts event-scoped staff reads to their assigned event ids before fetching drafts', async () => {
  mockAccess={isSuperAdmin:false,organizationRole:null,eventAccess:[{eventId:'assigned',permissions:['events.view']}]};
  readEvents.mockClear();listen.mockReturnValue(jest.fn());
  readEvents.mockResolvedValue({docs:[{id:'assigned',data:()=>({title:'Assigned draft',status:'draft'})},{id:'other',data:()=>({title:'Other draft',status:'draft'})}]});
  const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
  const {result,unmount}=renderHook(()=>useEvents(),{wrapper:({children}:{children:React.ReactNode})=><QueryClientProvider client={client}>{children}</QueryClientProvider>});
  await waitFor(()=>expect(result.current.data?.map(event=>event.id)).toEqual(['assigned']));
  expect(readEvents).toHaveBeenCalledWith(expect.objectContaining({constraints:[{where:['__name__','in',['assigned']]}]}));
  unmount();mockAccess={isSuperAdmin:true};
});
