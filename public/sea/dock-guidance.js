/** A compose suggestion is a local arrival effect, never a boat launch. */
export function createDockGuidance({ onOpen }) {
  let inside = null, moving = false, eligible = false, visited = false;
  let pending = false, intent = null, target = null;
  const atDock = position => typeof position?.nearDock === 'boolean' ? position.nearDock
    : Number.isFinite(position?.x) && Number.isFinite(position?.z) && Math.abs(position.x) < 1.5 && position.z < -4.4;
  const atLaunchSpot = position => target && Number.isFinite(position?.x) && Number.isFinite(position?.z) && Math.hypot(position.x - target.x, position.z - target.z) < .4;

  function restore(position) {
    inside = atDock(position); moving = false; eligible = false;
    visited = inside; pending = false; intent = null; target = null;
  }
  function suppress() {
    eligible = false; pending = false; intent = null; target = null;
    if (inside) visited = true;
  }
  function request({ useMiningGlow = false } = {}) {
    intent = { useMiningGlow: useMiningGlow === true };
    target = { x: 0, z: -5.9 };
    visited = false;
  }
  function setTarget(position) {
    if (!intent || !Number.isFinite(position?.x) || !Number.isFinite(position?.z)) return false;
    target = { x: position.x, z: position.z };
    return true;
  }
  function moveStarted() {
    moving = true;
    if (inside === false) eligible = true;
  }
  function observe(position, { stopped = false, canOpen = true, action = 'idle' } = {}) {
    const next = atDock(position);
    if (inside === null) { restore(position); return false; }
    if (action !== 'idle') suppress();
    if (!next) { visited = false; pending = false; }
    else if (!inside && moving && eligible && !visited) pending = true;
    inside = next;
    if (!stopped) return false;
    moving = false;
    if (!inside || visited || (!intent && !pending)) return false;
    // Dock routes pass through the wider interaction zone before their target.
    if (intent && !atLaunchSpot(position)) return false;
    const arrival = intent || { useMiningGlow: false };
    visited = true; pending = false; intent = null; target = null; eligible = false;
    if (!canOpen || action !== 'idle') return false;
    onOpen({ ...arrival });
    return true;
  }
  function arrive(position,{useMiningGlow=false,canOpen=true,action='idle'}={}) {
    // An authoritative jump has no walking edge, and may replace a seated pose.
    restore(position);request({useMiningGlow});setTarget(position);
    return observe(position,{stopped:true,canOpen,action});
  }
  return { restore, suppress, request, setTarget, moveStarted, observe, arrive, isWalkingToDock: () => intent !== null };
}
