import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { onSnapshot } from 'firebase/firestore';
import { RegistrationConversation } from '@/components/events/RegistrationConversation';
import { functionsClient } from '@/services/functionsClient';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { listenForConversationWakeup } from '@/utils/conversationWakeup';
jest.mock('@react-navigation/native', () => ({ useFocusEffect: (callback: () => void) => { require('react').useEffect(callback, [callback]); } }));
jest.mock('firebase/firestore', () => ({ collection: jest.fn(), orderBy: jest.fn(), query: jest.fn(), onSnapshot: jest.fn() }));
jest.mock('@/services/firebase', () => ({ getFirestoreDb: jest.fn() }));
jest.mock('@/services/functionsClient', () => ({ functionsClient: { call: jest.fn().mockResolvedValue({}) } }));
jest.mock('@/utils/conversationWakeup', () => ({ listenForConversationWakeup: jest.fn(() => jest.fn()) }));
const stop = jest.fn();
const snapshot = (bodies: string[]) => ({ empty: !bodies.length, metadata: { fromCache: false }, docs: bodies.map((body, i) => ({ id: `m${i}`, data: () => ({ body, senderRole: 'organizer' }) })) });
beforeEach(() => { jest.clearAllMocks(); jest.mocked(onSnapshot).mockReturnValue(stop); });
function next(index: number, value: unknown) { act(() => { (jest.mocked(onSnapshot).mock.calls[index][1] as (value: unknown) => void)(value); }); }
it('shows live admin replies and reconnects an already-open conversation without losing messages', () => {
  const screen = render(<ThemeProvider><RegistrationConversation eventId="e" registrationId="r" /></ThemeProvider>);
  next(0, snapshot(['Admin reply']));
  expect(screen.getByText('Admin reply')).toBeTruthy();
  act(() => { jest.mocked(listenForConversationWakeup).mock.calls[0][2](); });
  expect(stop).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Admin reply')).toBeTruthy();
  next(1, snapshot(['Admin reply', 'New reply after backgrounding']));
  expect(screen.getByText('New reply after backgrounding')).toBeTruthy();
  next(0, snapshot([]));
  expect(screen.getByText('New reply after backgrounding')).toBeTruthy();
  next(1, { ...snapshot([]), metadata: { fromCache: true } });
  expect(screen.getByText('New reply after backgrounding')).toBeTruthy();
  screen.unmount();
  expect(stop).toHaveBeenCalledTimes(2);
});
it('offers retry after a read failure and clears the error once the reply arrives', () => {
  const screen = render(<ThemeProvider><RegistrationConversation eventId="e" registrationId="r" /></ThemeProvider>);
  act(() => { (jest.mocked(onSnapshot).mock.calls[0][2] as (error: Error) => void)(new Error('Connection interrupted')); });
  fireEvent.press(screen.getByRole('button', { name: 'Retry messages' }));
  expect(onSnapshot).toHaveBeenCalledTimes(2);
  next(1, snapshot(['Recovered reply']));
  expect(screen.getByText('Recovered reply')).toBeTruthy();
  expect(screen.queryByText('Connection interrupted')).toBeNull();
});

it('marks only incoming messages read once, including across reconnects', () => {
  render(<ThemeProvider><RegistrationConversation eventId="e" registrationId="r" /></ThemeProvider>);
  next(0, snapshot(['Admin reply']));
  next(0, snapshot(['Admin reply']));
  act(() => jest.mocked(listenForConversationWakeup).mock.calls[0][2]());
  next(1, snapshot(['Admin reply']));
  const own = snapshot(['Own message']);
  own.docs[0].data = () => ({ body: 'Own message', senderRole: 'member' });
  next(1, own);
  expect(jest.mocked(functionsClient.call).mock.calls.filter(([name]) => name === 'registrations_markMessagesRead')).toHaveLength(1);
});

it('reveals the latest reply on opening and on a new message, without scrolling for duplicate snapshots', () => {
  const reveal = jest.fn();
  render(<ThemeProvider><RegistrationConversation eventId="e" registrationId="r" onNewMessage={reveal} /></ThemeProvider>);
  next(0, snapshot(['First reply']));
  expect(reveal).toHaveBeenCalledWith(true);
  next(0, snapshot(['First reply']));
  expect(reveal).toHaveBeenCalledTimes(1);
  next(0, snapshot(['First reply', 'Latest reply']));
  expect(reveal).toHaveBeenLastCalledWith(false);
  expect(reveal).toHaveBeenCalledTimes(2);
});
