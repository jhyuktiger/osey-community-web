import { LOCALES, type SiteLocale } from './locales.ts';

export const LANGUAGE_PREFERENCE_KEY = 'odyssey-osey-language-v1';

// This function is also serialized into the head script. Keep it self-contained.
export function preferredEntryHref(currentHref: string, preference: unknown, navigationType: string, supported: readonly string[]): string | null {
  if (currentHref !== '/' || navigationType === 'back_forward') return null;
  if (typeof preference !== 'string' || preference === 'ko' || !supported.includes(preference)) return null;
  return '/' + preference;
}

export function rememberLanguageChoice(locale: SiteLocale): void {
  try { localStorage.setItem(LANGUAGE_PREFERENCE_KEY, locale); } catch { /* Optional device preference. */ }
}

// A saved explicit choice can resume before Korean content paints. Deep links,
// queries, hashes and history restoration always keep their requested address.
export function languagePreferenceBootstrap(): string {
  return `try{const target=(${preferredEntryHref.toString()})(location.pathname+location.search+location.hash,localStorage.getItem(${JSON.stringify(LANGUAGE_PREFERENCE_KEY)}),performance.getEntriesByType('navigation')[0]?.type||'navigate',${JSON.stringify(LOCALES)});if(target)location.replace(target)}catch(e){}`;
}
