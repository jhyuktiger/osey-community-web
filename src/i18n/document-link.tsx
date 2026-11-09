'use client';

import NextLink from 'next/link';
import { useSyncExternalStore, type ComponentProps } from 'react';
import { flushSync } from 'react-dom';
import { createDocumentPrefetchLifecycle } from './document-prefetch-lifecycle';

let lifecycle: ReturnType<typeof createDocumentPrefetchLifecycle> | undefined;
const subscribe = (listener: () => void) => {
  lifecycle ??= createDocumentPrefetchLifecycle(window, flushSync);
  return lifecycle.subscribe(listener);
};
const getSnapshot = () => lifecycle?.getSnapshot() ?? false;
const getServerSnapshot = () => false;

/** Keep the caller's prefetch policy, cancelling queued work at document exit. */
export default function DocumentLink(props: ComponentProps<typeof NextLink>) {
  const departing = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return <NextLink {...props} prefetch={departing ? false : props.prefetch} />;
}
