'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { createCopyFeedback } from '@/lib/copy-feedback';

export function useCopyFeedback() {
  const [feedback] = useState(() => createCopyFeedback(value => navigator.clipboard.writeText(value)));
  const state = useSyncExternalStore(feedback.subscribe, feedback.getSnapshot, feedback.getServerSnapshot);
  useEffect(() => () => { feedback.reset(); }, [feedback]);
  return { ...state, copy: feedback.copy, reset: feedback.reset };
}
