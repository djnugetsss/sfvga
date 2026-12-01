/** Share an identical live query across mounted screens; release it with the last subscriber. */
const subscriptions = new WeakMap<object, Map<string, { count: number; stop: () => void }>>();
export function shareSubscription(owner: object, key: string, start: () => () => void) {
  let entries = subscriptions.get(owner);
  if (!entries) { entries = new Map(); subscriptions.set(owner, entries); }
  let entry = entries.get(key);
  if (!entry) { entry = { count: 0, stop: start() }; entries.set(key, entry); }
  entry.count++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--entry!.count === 0) { entry!.stop(); entries!.delete(key); }
  };
}
