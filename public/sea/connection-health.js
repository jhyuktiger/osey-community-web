const MAX_BUFFER = 65536;

/** Called by the visible socket heartbeat; has no timers or reconnect side effects. */
export function createConnectionWatchdog({ now = () => performance.now() } = {}) {
  let heardAt = now(), pingAt = -Infinity, blockedAt = null, expired = false;
  function reset() { heardAt = now(); pingAt = -Infinity; blockedAt = null; expired = false; }
  function heard() { if (!expired) heardAt = now(); }
  function tick(socket) {
    if (expired) return 'expired';
    if (!socket || socket.readyState !== 1) return 'closed';
    const time = now();
    let reason;
    if (socket.bufferedAmount > MAX_BUFFER) {
      if (blockedAt === null) blockedAt = time;
      if (time - blockedAt >= 5000) reason = 'backpressure';
    } else blockedAt = null;
    if (time - heardAt >= 15000) reason ||= 'timeout';
    if (reason) { expired = true; return reason; }
    if (blockedAt === null && time - pingAt >= 5000) {
      try { socket.send('{"type":"ping"}'); pingAt = time; }
      catch { return 'closed'; }
    }
    return 'alive';
  }
  return { reset, heard, tick };
}

/** Personal presentation preference: never removes a player's collision body. */
export function createSocialVisibility(initial = []) {
  const valid = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
  const hidden = new Set((Array.isArray(initial) ? initial : []).filter(valid).slice(-50));
  function toggle(id) {
    if (!valid(id)) return false;
    if (!hidden.delete(id)) { hidden.add(id); if (hidden.size > 50) hidden.delete(hidden.values().next().value); }
    return true;
  }
  function present(player) {
    if (!hidden.has(player.id)) return player;
    const shown = { ...player, nickname: '숨긴 여행자' };
    if (shown.action === 'emote') {
      delete shown.action; delete shown.emote; delete shown.actionId; delete shown.actionProgress;
    }
    return shown;
  }
  return { toggle, present, isHidden: id => hidden.has(id), ids: () => [...hidden] };
}
