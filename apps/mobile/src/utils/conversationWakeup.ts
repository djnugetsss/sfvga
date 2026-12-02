import { AppState } from 'react-native';

/** Reattach a paused conversation when its app resumes, reconnects, or receives a reply tap. */
export function listenForConversationWakeup(eventId: string, registrationId: string, refresh: () => void) {
  let queued: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    if (queued !== undefined) return;
    queued = setTimeout(() => { queued = undefined; refresh(); }, 0);
  };
  const app = AppState.addEventListener('change', state => { if (state === 'active') schedule(); });
  type Notice = { type?: string; eventId?: string; registrationId?: string };
  const matches = (data?: Notice) => data?.type === 'registration_message' && data.eventId === eventId && (!data.registrationId || data.registrationId === registrationId);
  const push = (event: { detail?: Notice }) => { if (matches(event.detail)) schedule(); };
  const worker = (event: { data?: { type?: string; data?: Notice } }) => {
    if (event.data?.type === 'sfvga-notification-open' && matches(event.data.data)) schedule();
  };
  type Target = { addEventListener?: (name: string, handler: never) => void; removeEventListener?: (name: string, handler: never) => void };
  const browser = globalThis as unknown as Target & { document?: Target & { visibilityState?: string }; navigator?: { serviceWorker?: Target } };
  const visible = () => { if (browser.document?.visibilityState === 'visible') schedule(); };
  const bindings: [Target | undefined, string, unknown][] = [[browser, 'focus', schedule], [browser, 'online', schedule], [browser, 'sfvga-push-open', push], [browser.document, 'visibilitychange', visible], [browser.navigator?.serviceWorker, 'message', worker]];
  bindings.forEach(([target, name, handle]) => target?.addEventListener?.(name, handle as never));
  return () => {
    app.remove();
    if (queued !== undefined) clearTimeout(queued);
    bindings.forEach(([target, name, handle]) => target?.removeEventListener?.(name, handle as never));
  };
}
