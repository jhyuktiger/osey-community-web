'use client';

import { useSyncExternalStore } from 'react';
import { BITCOIN_PROGRESS_KEY, createBitcoinProgressStore } from '@/lib/bitcoin-progress';

const store = createBitcoinProgressStore(() => window.localStorage);
let subscribers = 0;

function onStorage(event: StorageEvent) {
  if (event.key !== null && event.key !== BITCOIN_PROGRESS_KEY) return;
  try { if (event.storageArea !== window.localStorage) return; }
  catch { store.refresh(); return; }
  store.refresh();
}

function subscribe(listener: () => void) {
  const unsubscribe = store.subscribe(listener);
  if (subscribers++ === 0) window.addEventListener('storage', onStorage);
  store.refresh();
  return () => {
    unsubscribe();
    if (--subscribers === 0) window.removeEventListener('storage', onStorage);
  };
}

export function useBitcoinProgress() {
  const snapshot = useSyncExternalStore(subscribe, store.getSnapshot, store.getServerSnapshot);
  return { ...snapshot, toggleRead: store.toggleRead, markRead: store.markRead, visit: store.visit, visitTopic: store.visitTopic };
}
