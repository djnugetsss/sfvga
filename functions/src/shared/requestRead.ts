/** Coalesce identical reads within one callable request; never cache across requests. */
const reads = new WeakMap<object, Map<string, Promise<unknown>>>();
export function readForRequest<T>(request: object, key: string, read: () => Promise<T>): Promise<T> {
  let entries = reads.get(request);
  if (!entries) { entries = new Map(); reads.set(request, entries); }
  let pending = entries.get(key);
  if (!pending) { pending = read(); entries.set(key, pending); }
  return pending as Promise<T>;
}
