import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createThemePreference, themePreferenceBootstrap, THEME_PREFERENCE_KEY, type ThemeMode } from '../src/lib/theme-preference.ts';

test('fresh visits follow system changes without saving an automatic preference', () => {
  const writes: ThemeMode[] = [];
  const preference = createThemePreference({ read: () => null, write: theme => writes.push(theme), systemDark: true });
  assert.equal(preference.theme, 'dark');
  assert.equal(preference.setSystemDark(false), 'light');
  assert.equal(preference.setSystemDark(true), 'dark');
  assert.deepEqual(writes, []);
});

test('only explicit light and dark preferences override either system setting', () => {
  for (const saved of ['light', 'dark'] as const) {
    const preference = createThemePreference({ read: () => saved, write: () => {}, systemDark: saved === 'light' });
    assert.equal(preference.theme, saved);
    assert.equal(preference.setSystemDark(false), saved);
    assert.equal(preference.setSystemDark(true), saved);
  }
  for (const saved of [undefined, null, '', 'system', 'Dark', 'LIGHT', ' dark ', '{}', true, {}]) {
    const preference = createThemePreference({ read: () => saved, write: () => {}, systemDark: true });
    assert.equal(preference.theme, 'dark');
    assert.equal(preference.setSystemDark(false), 'light');
  }
});

test('a manual toggle uses the latest automatic theme, persists it and stops following the system', () => {
  const writes: ThemeMode[] = [];
  const preference = createThemePreference({ read: () => null, write: theme => writes.push(theme), systemDark: false });
  preference.setSystemDark(true);
  assert.equal(preference.toggle(), 'light');
  assert.deepEqual(writes, ['light']);
  assert.equal(preference.setSystemDark(true), 'light');
  assert.equal(preference.toggle(), 'dark');
  assert.deepEqual(writes, ['light', 'dark']);
  assert.equal(preference.setSystemDark(false), 'dark');
});

test('blocked storage reads still allow automatic changes and an explicit manual choice', () => {
  const writes: ThemeMode[] = [];
  const preference = createThemePreference({ read: () => { throw Error('blocked'); }, write: theme => writes.push(theme), systemDark: true });
  assert.equal(preference.theme, 'dark');
  assert.equal(preference.setSystemDark(false), 'light');
  assert.equal(preference.toggle(), 'dark');
  assert.deepEqual(writes, ['dark']);
  assert.equal(preference.setSystemDark(false), 'dark');
});

test('a failed storage write never discards the current page manual choice', () => {
  const preference = createThemePreference({ read: () => null, write: () => { throw Error('quota'); }, systemDark: true });
  assert.equal(preference.toggle(), 'light');
  assert.equal(preference.theme, 'light');
  assert.equal(preference.setSystemDark(false), 'light');
  assert.equal(preference.setSystemDark(true), 'light');
  assert.equal(preference.toggle(), 'dark');
  assert.equal(preference.setSystemDark(false), 'dark');
});

test('the prepaint script applies system defaults and valid manual overrides even when storage is blocked', () => {
  const run = (saved: unknown, systemDark: boolean, blocked = false) => {
    const document = { documentElement: { dataset: {} as { theme?: string } } };
    vm.runInNewContext(themePreferenceBootstrap(), {
      document,
      localStorage: { getItem: (key: string) => { assert.equal(key, THEME_PREFERENCE_KEY); if (blocked) throw Error('blocked'); return saved; } },
      window: { matchMedia: (query: string) => { assert.equal(query, '(prefers-color-scheme: dark)'); return { matches: systemDark }; } },
    });
    return document.documentElement.dataset.theme;
  };
  for (const saved of [undefined, null, '', 'auto', 'Dark', ' dark ']) {
    assert.equal(run(saved, true), 'dark');
    assert.equal(run(saved, false), 'light');
  }
  assert.equal(run('light', true), 'light');
  assert.equal(run('dark', false), 'dark');
  assert.equal(run('light', true, true), 'dark');
  assert.equal(run('dark', false, true), 'light');
});

test('the prepaint script has a safe light fallback if browser preference APIs are unavailable', () => {
  const document = { documentElement: { dataset: {} as { theme?: string } } };
  vm.runInNewContext(themePreferenceBootstrap(), { document, window: {} });
  assert.equal(document.documentElement.dataset.theme, 'light');
});

test('selecting system after a manual choice resumes the latest device preference', () => {
  const writes: string[] = [];
  const preference = createThemePreference({read: () => 'light', write: value => writes.push(value), systemDark: false});
  assert.equal(preference.mode, 'light');
  preference.setSystemDark(true);
  assert.equal(preference.theme, 'light');
  assert.equal(preference.select('system'), 'dark');
  assert.equal(preference.mode, 'system');
  assert.deepEqual(writes, ['system']);
  assert.equal(preference.setSystemDark(false), 'light');
  assert.equal(preference.select('dark'), 'dark');
  assert.equal(preference.setSystemDark(false), 'dark');
});

test('explicit system survives denied writes in memory and keeps following device changes', () => {
  const preference = createThemePreference({read: () => 'dark', write: () => {throw Error('quota');}, systemDark: false});
  assert.equal(preference.select('system'), 'light');
  assert.equal(preference.mode, 'system');
  assert.equal(preference.setSystemDark(true), 'dark');
  assert.equal(preference.select('light'), 'light');
  assert.equal(preference.mode, 'light');
  assert.equal(preference.setSystemDark(true), 'light');
});
