export type NativeShareState = Readonly<{
  status: 'idle' | 'pending' | 'shared' | 'error';
  pending: boolean;
}>;
type PageShare = Readonly<{ title: string; url: string }>;

export function supportsNativePageShare(environment: {
  secure: boolean;
  mobileInput: boolean;
  touchPoints: number;
  touchEvents: boolean;
  shareAvailable: boolean;
}) {
  return environment.secure && environment.mobileInput && (environment.touchPoints > 0 || environment.touchEvents) && environment.shareAvailable;
}

/** Invoke inside the click gesture; native promises cannot be cancelled. */
export function createNativeShareFeedback(
  sharePage: (data: PageShare) => Promise<void>,
  isCurrent: (data: PageShare) => boolean = () => true,
) {
  const initial: NativeShareState = { status: 'idle', pending: false };
  let state = initial;
  let pending = false;
  let generation = 0;
  const listeners = new Set<() => void>();
  function publish(next: NativeShareState) {
    state = next;
    listeners.forEach(listener => listener());
  }
  async function share(data: PageShare) {
    if (pending) return;
    pending = true;
    const request = ++generation;
    publish({ status: 'pending', pending: true });
    let status: NativeShareState['status'];
    try {
      // No await or asynchronous capability check may precede this call.
      await sharePage(data);
      status = 'shared';
    } catch (error) {
      status = error && typeof error === 'object' && 'name' in error && error.name === 'AbortError' ? 'idle' : 'error';
    }
    pending = false;
    publish({ status: request === generation && isCurrent(data) ? status : 'idle', pending: false });
  }
  function reset() {
    generation++;
    publish({ status: 'idle', pending });
  }
  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }
  return { share, reset, subscribe, getSnapshot: () => state, getServerSnapshot: () => initial };
}
