import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getDocs, onSnapshot } from 'firebase/firestore';
import { useRegistrations } from '@/hooks/useRegistrations';
import { useEventTickets } from '@/hooks/useEventTickets';

jest.mock('@/services/firebase', () => ({ getFirestoreDb: jest.fn() }));
jest.mock('firebase/firestore', () => ({ collection: jest.fn(), getDocs: jest.fn(), onSnapshot: jest.fn() }));
const read = jest.mocked(getDocs);
const subscribe = jest.mocked(onSnapshot);

beforeEach(() => { jest.clearAllMocks(); read.mockResolvedValue({ docs: [] } as never); subscribe.mockReturnValue(jest.fn()); });
it('uses each registration snapshot directly without another full collection read', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  const hook = renderHook(() => { const query = useRegistrations('event'); return { data: query.data, isSuccess: query.isSuccess }; }, { wrapper: ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
  await waitFor(() => expect(hook.result.current.isSuccess).toBe(true));
  const receive = subscribe.mock.calls[0][1] as (snapshot: unknown) => void;
  const initialReads = read.mock.calls.length;
  await act(async () => receive({ docs: [{ id: 'r', data: () => ({ payerName: 'Saved Payer', reviewStatus: 'approved' }) }] }));
  await waitFor(() => expect(hook.result.current.data?.[0]?.payerName).toBe('Saved Payer'));
  expect(read.mock.calls.length).toBe(initialReads);
  expect(invalidate).not.toHaveBeenCalled();
});
it('keeps ticket listeners when registration objects update but their IDs do not change', () => {
  const hook = renderHook(({ ids }) => useEventTickets('event', ids), { initialProps: { ids: ['r1', 'r2'] } });
  expect(subscribe).toHaveBeenCalledTimes(2);
  hook.rerender({ ids: ['r2', 'r1'] });
  expect(subscribe).toHaveBeenCalledTimes(2);
  hook.rerender({ ids: ['r1', 'r2', 'r3'] });
  expect(subscribe).toHaveBeenCalledTimes(5);
});
