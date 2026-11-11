import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import * as config from '../src/i18n/ga4-config.ts';

type Api = typeof import('../src/i18n/ga4-client.ts');
function fixture(options: { href?: string; saved?: string | null; storageBlocked?: boolean; writesBlocked?: boolean; dnt?: string; windowDnt?: string; gpc?: boolean } = {}) {
  const source = stripTypeScriptTypes(readFileSync(new URL('../src/i18n/ga4-client.ts', import.meta.url), 'utf8')).replace(/^import[^\n]+\n/gm, '').replace(/^export /gm, '');
  let location = new URL(options.href ?? 'https://osey.app/en/academy/02?utm_source=youtube&utm_medium=organic&utm_campaign=oneai&email=private#secret');
  let saved = options.saved === undefined ? 'enabled' : options.saved;
  let blocked = options.storageBlocked ?? false;
  let visible = true;
  const events = new EventTarget();
  const documentEvents = new EventTarget();
  const scripts: Record<string, unknown>[] = [];
  const cookieWrites: string[] = [];
  const playback = new Set<(event: 'video_start' | 'video_complete', id: string) => void>();
  const privacy = { doNotTrack: options.dnt, globalPrivacyControl: options.gpc, onLine: true };
  const browser: Record<string, any> = {
    get location() { return location; },
    doNotTrack: options.windowDnt,
    localStorage: { getItem(key: string) { assert.equal(key, config.GA4_PREFERENCE_KEY); if (blocked) throw Error('denied'); return saved; }, setItem(key: string, value: string) { assert.equal(key, config.GA4_PREFERENCE_KEY); if (blocked || options.writesBlocked) throw Error('denied'); saved = value; } },
    addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events),
    history: {
      pushState(_state: unknown, _unused: string, href?: string | URL | null) { assert.equal(browser['ga-disable-' + config.GA4_MEASUREMENT_ID], href && !config.ga4Route(new URL(href, location).pathname) ? true : browser['ga-disable-' + config.GA4_MEASUREMENT_ID]); if (href) location = new URL(href, location); },
      replaceState(_state: unknown, _unused: string, href?: string | URL | null) { if (href) location = new URL(href, location); },
    },
  };
  const document = {
    get visibilityState() { return visible ? 'visible' : 'hidden'; },
    referrer: 'https://www.youtube.com/watch?v=private-referrer',
    title: 'PRIVATE USER INPUT MUST NOT LEAK',
    createElement() { const listeners = new Map<string, () => void>(); return { addEventListener(name: string, fn: () => void) { listeners.set(name, fn); }, remove() {}, fail() { listeners.get('error')?.(); } }; },
    head: { append(script: Record<string, unknown>) { scripts.push(script); } },
    set cookie(value: string) { cookieWrites.push(value); },
    addEventListener: documentEvents.addEventListener.bind(documentEvents), removeEventListener: documentEvents.removeEventListener.bind(documentEvents),
  };
  const names = Object.keys(config);
  const load = new Function('window', 'document', 'navigator', 'subscribeVideoUsage', ...names, source + '\nreturn {getGa4Preference,setGa4Preference,subscribeGa4Preference,isGa4PrivacySignal,startGa4Tracking,trackGa4Route};');
  const api = load(browser, document, privacy, (listener: (event: 'video_start' | 'video_complete', id: string) => void) => { playback.add(listener); return () => playback.delete(listener); }, ...names.map(name => config[name as keyof typeof config])) as Api;
  const commands = () => (browser.dataLayer ?? []).map((entry: IArguments) => Array.from(entry));
  const gaEvents = () => commands().filter((entry: unknown[]) => entry[0] === 'event');
  return { api, browser, scripts, commands, gaEvents, cookieWrites, privacy,
    video(event: 'video_start' | 'video_complete', id: string) { for (const listener of playback) listener(event, id); },
    storage(value: string | null) { saved = value; const event = new Event('storage'); Object.assign(event, { key: config.GA4_PREFERENCE_KEY }); events.dispatchEvent(event); },
    blockStorage() { blocked = true; },
    visible(value: boolean) { visible = value; documentEvents.dispatchEvent(new Event('visibilitychange')); },
    pop(href: string) { location = new URL(href, location); events.dispatchEvent(new Event('popstate')); },
  };
}

test('manual pageviews are canonical, SDK initializes once and first-party failures cannot block playback', () => {
  const f = fixture(); const stop = f.api.startGa4Tracking();
  f.api.trackGa4Route('/en/academy/02');
  assert.equal(f.scripts.length, 1);
  assert.equal(f.scripts[0].src, 'https://www.googletagmanager.com/gtag/js?id=' + config.GA4_MEASUREMENT_ID);
  assert.equal(f.scripts[0].referrerPolicy, 'no-referrer');
  assert.equal(f.gaEvents().length, 1);
  const page = f.gaEvents()[0][2];
  assert.equal(page.page_location, 'https://osey.app/en/academy/02');
  assert.equal(page.page_referrer, 'https://www.youtube.com/');
  assert.equal(page.campaign_source, 'youtube');
  assert.equal(page.locale, 'en');
  assert.ok(!JSON.stringify(f.commands()).match(/private|PRIVATE|email=|#secret|gclid/));
  const setup = f.commands().find((entry: unknown[]) => entry[0] === 'config')![2];
  assert.equal(setup.send_page_view, false); assert.equal(setup.cookie_expires, 31_536_000); assert.equal(setup.cookie_update, false);
  assert.equal(setup.allow_google_signals, false); assert.equal(setup.allow_ad_personalization_signals, false);
  f.video('video_start', 'W0BkfjaXuj8'); f.video('video_complete', 'W0BkfjaXuj8');
  assert.deepEqual(f.gaEvents().map((e: unknown[]) => e[1]), ['page_view', 'video_start', 'video_complete']);
  assert.equal(f.gaEvents()[1][2].lesson_id, '02');
  f.video('video_start', 'unknown'); assert.equal(f.gaEvents().length, 3);
  stop(); const stopAgain = f.api.startGa4Tracking(); f.api.trackGa4Route('/en/academy/02');
  assert.equal(f.scripts.length, 1); assert.equal(f.gaEvents().length, 3, 'Strict Mode and locale tracker remounts do not duplicate pageviews'); stopAgain();
});

test('excluded SPA paths disable before history mutation and no event crosses the boundary', () => {
  const f = fixture(); const stop = f.api.startGa4Tracking();
  f.browser.history.pushState(null, '', '/en/support?question=private');
  assert.equal(f.browser['ga-disable-' + config.GA4_MEASUREMENT_ID], true);
  f.video('video_start', 'W0BkfjaXuj8'); f.api.trackGa4Route('/en/support');
  assert.equal(f.gaEvents().length, 1);
  f.browser.history.replaceState(null, '', '/en/academy/06?email=private'); f.api.trackGa4Route('/en/academy/06');
  assert.equal(f.browser['ga-disable-' + config.GA4_MEASUREMENT_ID], false);
  assert.equal(f.gaEvents().length, 2); assert.equal(f.gaEvents()[1][2].campaign_source, '');
  f.pop('/en/staking?amount=private'); assert.equal(f.browser['ga-disable-' + config.GA4_MEASUREMENT_ID], true);
  f.video('video_start', 'lq0XpqfWpg4'); assert.equal(f.gaEvents().length, 2); stop();
});

test('excluded/settings/local origins, privacy signals and blocked preferences load no SDK', () => {
  for (const options of [{ href: 'https://osey.app/analytics' }, { href: 'https://osey.app/nodes' }, { href: 'http://127.0.0.1:3000/academy/01' }, { href: 'https://preview.osey.app/academy/01' }, { dnt: '1' }, { dnt: 'yes' }, { windowDnt: 'yes' }, { gpc: true }, { saved: 'disabled' }, { saved: 'invalid' }, { storageBlocked: true }]) {
    const f = fixture(options); const stop = f.api.startGa4Tracking();
    assert.equal(f.scripts.length, 0, JSON.stringify(options)); assert.equal(f.gaEvents().length, 0); assert.equal(f.browser['ga-disable-' + config.GA4_MEASUREMENT_ID], true); stop();
  }
});

test('opt-out immediately disables, clears known GA cookies and synchronizes across tabs', () => {
  const f = fixture(); const stop = f.api.startGa4Tracking(); let changes = 0;
  const unlisten = f.api.subscribeGa4Preference(() => { changes++; });
  assert.equal(f.api.setGa4Preference(false), true); assert.equal(f.api.getGa4Preference(), 'disabled');
  assert.equal(f.browser['ga-disable-' + config.GA4_MEASUREMENT_ID], true); assert.ok(f.cookieWrites.some(cookie => cookie.startsWith('_ga=')));
  f.video('video_start', 'W0BkfjaXuj8'); assert.equal(f.gaEvents().length, 1);
  f.storage('enabled'); assert.equal(f.browser['ga-disable-' + config.GA4_MEASUREMENT_ID], false);
  f.storage('disabled'); assert.equal(f.browser['ga-disable-' + config.GA4_MEASUREMENT_ID], true); assert.equal(changes, 3);
  f.blockStorage(); assert.equal(f.api.setGa4Preference(true), false); assert.equal(f.api.getGa4Preference(), 'unavailable');
  assert.equal(f.browser['ga-disable-' + config.GA4_MEASUREMENT_ID], true); unlisten(); stop();
});

test('a fresh browser loads no Google SDK or events until its choice is saved', () => {
  const f = fixture({ saved: null });
  const stop = f.api.startGa4Tracking();
  assert.equal(f.api.getGa4Preference(), 'disabled');
  assert.equal(f.scripts.length, 0);
  f.video('video_start', 'W0BkfjaXuj8');
  assert.equal(f.gaEvents().length, 0);
  assert.equal(f.api.setGa4Preference(true), true);
  assert.equal(f.scripts.length, 1);
  assert.deepEqual(f.gaEvents().map((event: unknown[]) => event[1]), ['page_view']);
  stop();
});

test('a blocked SDK cannot affect navigation or continue queueing playback', () => {
  const f = fixture(); const stop = f.api.startGa4Tracking();
  (f.scripts[0].fail as () => void)();
  const before = f.commands().length;
  f.video('video_start', 'W0BkfjaXuj8'); f.browser.history.pushState(null, '', '/about'); f.api.trackGa4Route('/about');
  assert.equal(f.commands().length, before); assert.equal(f.browser['ga-disable-' + config.GA4_MEASUREMENT_ID], true); stop();
});

test('failed opt-out writes stay disabled in this document even if reads still work', () => {
  const f = fixture({ writesBlocked: true }); const stop = f.api.startGa4Tracking();
  assert.equal(f.api.setGa4Preference(false), false);
  assert.equal(f.api.getGa4Preference(), 'unavailable');
  assert.equal(f.browser['ga-disable-' + config.GA4_MEASUREMENT_ID], true);
  f.browser.history.pushState(null, '', '/academy/01');
  assert.equal(f.browser['ga-disable-' + config.GA4_MEASUREMENT_ID], true);
  assert.equal(f.gaEvents().length, 1); stop();
});

test('the production www host measures with the same canonical apex URL', () => {
  const f = fixture({ href: 'https://www.osey.app/academy/01?email=private' }); const stop = f.api.startGa4Tracking();
  assert.equal(f.scripts.length, 1); assert.equal(f.gaEvents()[0][2].page_location, 'https://osey.app/academy/01'); stop();
});
