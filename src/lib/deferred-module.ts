/** Start a module on demand, share an in-flight import, and allow failed loads to retry. */
export function createDeferredModule<T>(importModule: () => Promise<T>) {
  let pending: Promise<T> | undefined;
  return {
    load(): Promise<T> {
      pending ??= importModule().catch(error => {
        pending = undefined;
        throw error;
      });
      return pending;
    },
  };
}
