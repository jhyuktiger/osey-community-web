import { phraseById } from './social-actions.js';

export const HARBOR_JOURNEY_COPY = Object.freeze({
  firstVisitGoal: '내 해변에 도착했어요. 첫 종이배를 띄우고 친구에게 답장 링크를 보내 보세요.',
  invitationArrival: '초대받은 해변에 도착했어요. 같은 링크로 들어온 친구와 만날 수 있어요.',
  friendGoal: '서로 인사 주고받기',
  friendWaiting: '같은 해변의 친구와 한마디씩 건네 보세요.',
  friendSent: '인사를 건넸어요. 친구의 한마디를 기다려 보세요.',
  friendReceived: '친구가 인사를 건넸어요. 한마디로 답해 보세요.',
  friendComplete: '친구와 인사를 주고받았어요.',
});

export const EXPLORE_DESTINATIONS = Object.freeze([
  { id: 'dock', label: '종이배 띄우기', place: '달빛선착장' },
  { id: 'bench', label: '앉아서 쉬기', place: '달빛해변 · 벤치' },
  { id: 'shore', label: '바다 바라보기', place: '달빛바다' },
  { id: 'mining', label: '비트코인 알아보기', place: '달빛파크' },
].map(value => Object.freeze(value)));

/** Keep arrival guidance pending while the initial profile sheet is open. */
export function createArrivalGuidance({ invited = false, firstVisit = false } = {}) {
  let pending = invited === true ? 'invitation' : firstVisit === true ? 'first-visit' : null;
  return {
    take({ profileReady = false } = {}) {
      if (profileReady !== true || !pending) return null;
      const kind = pending; pending = null;
      return { kind, message: kind === 'invitation' ? HARBOR_JOURNEY_COPY.invitationArrival : HARBOR_JOURNEY_COPY.firstVisitGoal };
    },
  };
}

export const GREETING_WINDOW_SECONDS = 60;
const validId = value => typeof value === 'string' && value.length > 0 && value.length <= 128;

/** Observe only server quick-chat broadcasts, never outgoing requests or room snapshots.
 * Timestamps use the room protocol's seconds. This local objective grants no reward.
 */
export function createFriendGreetingObjective({ now = () => Date.now() / 1000, onChange = () => {} } = {}) {
  let startedAt = now(), selfId = null, known = new Set(), completedAt = null;
  const recent = new Map(), latestSeen = new Map();
  const prune = time => {
    for (const [id, at] of recent) {
      if (!Number.isFinite(time) || time - at > GREETING_WINDOW_SECONDS || at > time || (id !== selfId && !known.has(id))) recent.delete(id);
    }
  };
  const getState = () => {
    prune(now());
    const complete = completedAt !== null;
    const selfGreeted = complete || recent.has(selfId);
    const friendGreeted = complete || [...recent.keys()].some(id => id !== selfId && known.has(id));
    const status = complete ? 'complete' : selfGreeted ? 'sent' : friendGreeted ? 'received' : 'waiting';
    return { status, complete, selfGreeted, friendGreeted, completedAt };
  };
  const publishIfChanged = previous => {
    const next = getState();
    const changed = JSON.stringify(previous) !== JSON.stringify(next);
    if (changed) onChange(next);
    return changed;
  };
  const reconcile = (context, time) => {
    if (!validId(context.selfId)) return false;
    if (selfId && selfId !== context.selfId) { recent.clear(); completedAt = null; startedAt = time; }
    selfId = context.selfId;
    try { known = new Set(context.knownPlayerIds || []); } catch { known = new Set(); }
    prune(time); return true;
  };
  return {
    getState,
    /** Membership changes can remove credit, but can never create it. */
    reconcile(context = {}) {
      const previous = getState();
      if (!reconcile(context, now())) return false;
      return publishIfChanged(previous);
    },
    observe(event, context = {}) {
      const previous = getState(), time = now();
      if (!reconcile(context, time)) return false;
      if (!event || (event.type !== undefined && event.type !== 'quick-chat') || !validId(event.playerId) || !phraseById(event.phraseId)
        || !Number.isFinite(event.at) || !Number.isFinite(time) || !Number.isFinite(startedAt)
        || event.at < startedAt || event.at > time || time - event.at > GREETING_WINDOW_SECONDS) {
        publishIfChanged(previous); return false;
      }
      if (event.at <= (latestSeen.get(event.playerId) ?? -Infinity)) { publishIfChanged(previous); return false; }
      // Remember even an unknown sender so that a later player snapshot cannot
      // make the same old broadcast newly eligible.
      latestSeen.set(event.playerId, event.at);
      if (event.playerId !== selfId && !known.has(event.playerId)) { publishIfChanged(previous); return false; }
      if (completedAt !== null) return false;
      recent.set(event.playerId, event.at);
      const state = getState();
      if (state.selfGreeted && state.friendGreeted) completedAt = Math.max(...recent.values());
      publishIfChanged(previous);
      return completedAt !== null;
    },
    reset() {
      const previous = getState();
      recent.clear(); completedAt = null; startedAt = now();
      publishIfChanged(previous);
    },
  };
}
