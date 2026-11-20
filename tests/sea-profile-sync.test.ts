import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { badgeById, badgeForGuest } from '../public/sea/social-actions.js';

const SELF = 'a'.repeat(64);
const ROOM = '11111111-1111-4111-8111-111111111111';
const original = { id: SELF, nickname: 'Original', gender: 'male', color: 'cream', badge: 'moon' };
const updated = { id: SELF, nickname: 'Mobile latest', gender: 'female', color: 'rose', badge: 'shell' };

function fixture({ chosen = true, panel = null as string | null } = {}) {
  const source = readFileSync(new URL('../public/sea/app.js', import.meta.url), 'utf8');
  const helpers = source.slice(source.indexOf('function saveProfilePreference('), source.indexOf('function announce('));
  const sync = source.slice(source.indexOf('function syncPlayers('), source.indexOf('function connectionState('));
  const saved = new Map<string, string>();
  const name = { textContent: original.nickname };
  const count = { textContent: '' };
  const avatars: Record<string, unknown>[] = [];
  const profileKey = 'test.profile';
  if (chosen) saved.set(profileKey, JSON.stringify(original));
  const context = createContext({
    me: { ...original }, profileDraft: { ...original, nickname: 'Unsaved draft', color: 'mint' },
    panel, chosenProfileId: chosen ? SELF : undefined, requestedRoom: ROOM, profileKey,
    palette: { cream: { hex: '#ead8ae' }, rose: { hex: '#d5a8a7' }, mint: { hex: '#8fbcb0' }, blue: { hex: '#1755e8' } },
    badgeById, badgeForGuest, players: new Map(), connected: true, root: { dataset: {} },
    localStorage: { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value) },
    world: { setLocalAvatar: (value: Record<string, unknown>) => avatars.push(value), syncPlayers() {} },
    $: (selector: string) => selector === '#sea-self-name' ? name : count,
    socialVisibility: { present: (player: unknown) => player, isHidden: () => false },
    friendObjective: { reconcile() {} }, refreshFriendObjective() {},
    pruneWardrobeAppearances:()=>false,
  });
  runInContext(helpers + '\n' + sync, context);
  return { context, saved, name, avatars, profileKey };
}

test('another device updates every own profile field, the avatar, toolbar and stored preferences', () => {
  const f = fixture();
  f.context.players.set(SELF, { ...updated, x: 12, z: 8, action: 'jump' });
  f.context.syncPlayers();
  assert.deepEqual(JSON.parse(JSON.stringify(f.context.me)), updated);
  assert.equal(f.name.textContent, updated.nickname);
  assert.deepEqual(JSON.parse(f.saved.get(f.profileKey)!), updated);
  assert.equal(f.avatars.length, 1);
  assert.equal(f.avatars[0].color, '#d5a8a7');
  assert.equal(Object.hasOwn(f.context.me, 'action'), false, 'profile updates cannot copy the pose into own identity');
  f.context.syncPlayers();
  assert.equal(f.avatars.length, 1, 'an unchanged public snapshot does not recreate the avatar');
});

test('an external profile update preserves an open local draft and its preview', () => {
  const f = fixture({ panel: 'profile' });
  const draft = JSON.stringify(f.context.profileDraft);
  f.context.players.set(SELF, updated);
  f.context.syncPlayers();
  assert.equal(JSON.stringify(f.context.profileDraft), draft);
  assert.equal(f.avatars.length, 0, 'the editing preview stays under local draft control');
  assert.equal(f.context.me.nickname, updated.nickname, 'closing without saving returns to the accepted server profile');
  assert.equal(f.name.textContent, updated.nickname);
  assert.deepEqual(JSON.parse(f.saved.get(f.profileKey)!), updated);
});

test('an automatic profile snapshot does not complete first-visit character selection', () => {
  const f = fixture({ chosen: false });
  f.context.players.set(SELF, updated);
  f.context.syncPlayers();
  assert.equal(f.context.hasChosenProfile(), false);
  assert.equal(f.saved.has(f.profileKey), false);
});

test('cached appearance is sent only as a seed for a new room profile', () => {
  const f = fixture();
  const body = JSON.parse(JSON.stringify(f.context.initialSessionBody()));
  assert.deepEqual(body, { roomId: ROOM, profileIfNew: true, nickname: original.nickname, gender: original.gender, color: original.color, badge: original.badge });
  f.saved.set(f.profileKey, JSON.stringify({ ...original, nickname: '\u200b' }));
  assert.deepEqual(JSON.parse(JSON.stringify(f.context.initialSessionBody())), { roomId: ROOM });
});
