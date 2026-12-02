import { listenForConversationWakeup } from '@/utils/conversationWakeup';
let mockAppChange: (state: string) => void;
const mockRemove = jest.fn();
jest.mock('react-native', () => ({ AppState: { addEventListener: (_name: string, handler: (state: string) => void) => { mockAppChange = handler; return { remove: mockRemove }; } } }));
it('refreshes on resume and a matching reply tap, coalesces events and removes listeners', () => {
  jest.useFakeTimers();
  const handlers = new Map<string, (event: unknown) => void>();
  const originalAdd = Object.getOwnPropertyDescriptor(globalThis, 'addEventListener');
  const originalRemove = Object.getOwnPropertyDescriptor(globalThis, 'removeEventListener');
  Object.defineProperty(globalThis, 'addEventListener', { configurable: true, value: (name: string, handler: (event: unknown) => void) => handlers.set(name, handler) });
  Object.defineProperty(globalThis, 'removeEventListener', { configurable: true, value: (name: string) => handlers.delete(name) });
  try {
    const refresh = jest.fn();
    const stop = listenForConversationWakeup('e', 'r', refresh);
    mockAppChange('background'); jest.runOnlyPendingTimers(); expect(refresh).not.toHaveBeenCalled();
    mockAppChange('active'); handlers.get('focus')?.({}); jest.runOnlyPendingTimers(); expect(refresh).toHaveBeenCalledTimes(1);
    handlers.get('sfvga-push-open')?.({ detail: { type: 'registration_message', eventId: 'other' } });
    handlers.get('sfvga-push-open')?.({ detail: { type: 'registration_message', eventId: 'e', registrationId: 'other' } });
    jest.runOnlyPendingTimers(); expect(refresh).toHaveBeenCalledTimes(1);
    handlers.get('sfvga-push-open')?.({ detail: { type: 'registration_message', eventId: 'e', registrationId: 'r' } });
    jest.runOnlyPendingTimers(); expect(refresh).toHaveBeenCalledTimes(2);
    handlers.get('online')?.({}); stop(); jest.runOnlyPendingTimers(); expect(refresh).toHaveBeenCalledTimes(2);
    expect(mockRemove).toHaveBeenCalled(); expect(handlers.size).toBe(0);
  } finally {
    if (originalAdd) Object.defineProperty(globalThis, 'addEventListener', originalAdd); else Reflect.deleteProperty(globalThis, 'addEventListener');
    if (originalRemove) Object.defineProperty(globalThis, 'removeEventListener', originalRemove); else Reflect.deleteProperty(globalThis, 'removeEventListener');
    jest.useRealTimers();
  }
});
