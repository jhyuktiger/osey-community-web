/** Read native typing before a controlled search input is first reconciled. */
export function initialSearchDraft(input: HTMLInputElement | null): string | null {
  if (!input) return null;
  // A native edit can finish empty, matching the SSR value. A detached clone
  // retains the input's dirty-value flag without touching its live caret/IME.
  const probe = input.cloneNode() as HTMLInputElement;
  probe.defaultValue = input.value === '' ? ' ' : '';
  return probe.value !== probe.defaultValue ? input.value.slice(0, 160) : null;
}
