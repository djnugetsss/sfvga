type Notice = Record<string, string>;
let pending: Notice | undefined;
let listener: ((data: Notice) => void) | undefined;

/** Keep cold-start taps until authenticated navigation is ready. Never reload the app. */
export function openNotification(data: Notice) {
  if (listener) listener(data);
  else pending = data;
}

export function listenForNotificationNavigation(handle: (data: Notice) => void) {
  listener = handle;
  if (pending) {
    const data = pending;
    pending = undefined;
    handle(data);
  }
  return () => { if (listener === handle) listener = undefined; };
}

export function clearPendingNotification() { pending = undefined; }
