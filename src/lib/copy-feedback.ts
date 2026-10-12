export type CopyFeedbackState = Readonly<{
  status: 'idle' | 'pending' | 'success' | 'error';
  pending: boolean;
  value: string;
}>;

/** Clipboard writes cannot be cancelled, so reset invalidates only their feedback. */
export function createCopyFeedback(writeText: (value: string) => Promise<void>) {
  const initial: CopyFeedbackState = { status: 'idle', pending: false, value: '' };
  let state = initial;
  let pending = false;
  let generation = 0;
  const listeners = new Set<() => void>();
  function publish(next: CopyFeedbackState) {
    state = next;
    listeners.forEach(listener => listener());
  }
  async function copy(value: string) {
    if (pending) return;
    pending = true;
    const request = ++generation;
    publish({ status: 'pending', pending: true, value });
    let status: 'success' | 'error';
    try {
      await writeText(value);
      status = 'success';
    } catch {
      status = 'error';
    }
    pending = false;
    publish(request === generation
      ? { status, pending: false, value }
      : { status: 'idle', pending: false, value: '' });
  }
  function reset() {
    generation++;
    publish({ status: 'idle', pending, value: '' });
  }
  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }
  return { copy, reset, subscribe, getSnapshot: () => state, getServerSnapshot: () => initial };
}
