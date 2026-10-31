export const SITE_WALKTHROUGH_DISMISSED_KEY = 'osey-site-walkthrough-dismissed-v1';

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

// This module is shared by generated locales. Failed persistence must not make
// the same introduction reopen whenever a localized component remounts.
export function createSiteHelpVideoSession() {
  let dismissedInTab = false;
  let unpersistedDismissal = false;

  return {
    hasDismissed(storage: Storage | null): boolean {
      if (!storage) return dismissedInTab;
      try {
        if (storage.getItem(SITE_WALKTHROUGH_DISMISSED_KEY) === '1') {
          dismissedInTab = true;
          unpersistedDismissal = false;
          return true;
        }
        if (unpersistedDismissal) return dismissedInTab;
        // A genuine clear in readable storage resets a successful dismissal.
        dismissedInTab = false;
        return false;
      } catch {
        return dismissedInTab;
      }
    },
    dismiss(storage: Storage | null): void {
      dismissedInTab = true;
      unpersistedDismissal = true;
      if (!storage) return;
      try {
        storage.setItem(SITE_WALKTHROUGH_DISMISSED_KEY, '1');
        unpersistedDismissal = false;
      } catch {
        // Only this tab remembers the dismissal while storage is unavailable.
      }
    },
  };
}

export const siteHelpVideoSession = createSiteHelpVideoSession();
