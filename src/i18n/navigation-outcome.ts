// Transient cancellation belongs to the DOM event only. It carries no URL,
// draft or visitor data and is never serialized or stored in browser storage.
const blockedNavigations = new WeakSet<Event>();
export function markNavigationBlocked(event: Event) { blockedNavigations.add(event); }
export function isNavigationBlocked(event: Event) { return blockedNavigations.has(event); }
