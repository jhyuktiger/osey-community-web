export type Theme = 'light' | 'dark';
export type ThemeMode = Theme | 'system';
export const THEME_PREFERENCE_KEY = 'odyssey-concept-theme';

// This resolver is also serialized into the head script. Keep it self-contained.
export function resolveTheme(preference: unknown, systemDark: boolean): Theme {
  return preference === 'light' || preference === 'dark' ? preference : systemDark ? 'dark' : 'light';
}

export function createThemePreference({ read, write, systemDark }: {
  read: () => unknown;
  write: (theme: ThemeMode) => void;
  systemDark: boolean;
}) {
  let manual: unknown;
  try { manual = read(); } catch { /* Storage is optional. */ }
  let current = resolveTheme(manual, systemDark);
  return {
    get theme() { return current; },
    get mode(): ThemeMode { return manual === 'light' || manual === 'dark' ? manual : 'system'; },
    setSystemDark(dark: boolean): Theme {
      systemDark = dark;
      current = resolveTheme(manual, dark);
      return current;
    },
    select(mode: ThemeMode): Theme {
      manual = mode;
      current = resolveTheme(manual, systemDark);
      try { write(mode); } catch { /* Keep the explicit choice on this page. */ }
      return current;
    },
    toggle(): Theme {
      current = current === 'dark' ? 'light' : 'dark';
      // Keep the explicit choice for this page even if storage cannot save it.
      manual = current;
      try { write(current); } catch { /* Storage is optional. */ }
      return current;
    },
  };
}

export function themePreferenceBootstrap(): string {
  return `(()=>{let saved;let systemDark=false;try{saved=localStorage.getItem(${JSON.stringify(THEME_PREFERENCE_KEY)})}catch(e){}try{systemDark=window.matchMedia('(prefers-color-scheme: dark)').matches}catch(e){}document.documentElement.dataset.theme=(${resolveTheme.toString()})(saved,systemDark)})()`;
}
