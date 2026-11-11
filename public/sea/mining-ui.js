import { MINING_BOAT_EFFECT } from './mining-rules.js';

/** Keep the optional cosmetic out of the normal, free boat request. */
export function miningBoatFields(available, checked) {
  return available === true && checked === true ? { useMiningGlow: true } : {};
}
export function publicBoatEffect(boat) {
  return boat?.effect === MINING_BOAT_EFFECT ? MINING_BOAT_EFFECT : undefined;
}

/** Server acknowledgement owns both the mining start and the single glow charge. */
export function createMiningController({ request, beginMining, allowRepeat = false, endMining = () => {}, onChange = () => {}, onError = () => {}, onReward = () => {} }) {
  let state = { available: false, active: null, status: 'idle', progress: 0, phase: 'work' };
  let epoch = 0, revision = 0, pendingId = null;
  const rewardedIds=new Set(),cancelledIds=new Set();
  // Keep owned receipts for this controller's lifetime: a very late HTTP
  // response must not replay an animation after a fixed-size cache evicts it.
  function remember(set,id){set.add(id);}
  function confirmReward(actionId){
    if(!actionId||cancelledIds.has(actionId)||rewardedIds.has(actionId))return;
    remember(rewardedIds,actionId);onReward({actionId});
  }
  const snapshot = () => ({ ...state, active: state.active ? { ...state.active } : null });
  const changed = () => onChange(snapshot());
  const cancelRequest = actionId => {
    if (actionId) Promise.resolve().then(() => request({ action: 'cancel', actionId })).catch(() => {});
  };
  function settle(available,completedActionId) {
    const wasWorking = pendingId || state.active;
    const ownedId=state.active?.actionId||pendingId;
    // A retained boat glow alone cannot distinguish a repeat completion from
    // cancellation. Only the private server receipt (or finish HTTP ack) can.
    const rewardId=available&&completedActionId===ownedId?ownedId:!allowRepeat&&available&&!state.available?state.active?.actionId:null;
    ++epoch; pendingId = null;
    state = { available, active: null, status: available ? 'reward' : 'idle', progress: available ? 1 : 0, phase: available ? 'complete' : 'work' };
    if (wasWorking) endMining();
    changed();
    if (rewardId) confirmReward(rewardId);
  }
  function sync(mining, expectedRevision) {
    if (!mining || typeof mining.available !== 'boolean') return;
    // An HTTP snapshot must not replace an owner push received while it waited.
    if (expectedRevision !== undefined && expectedRevision !== revision) return;
    ++revision;
    const matchesActive=state.active&&mining.active?.actionId===state.active.actionId;
    const matchesPending=state.status==='starting'&&mining.active?.actionId===pendingId;
    if((allowRepeat||!mining.available)&&(matchesActive||matchesPending)){state.available=mining.available;changed();return;}
    settle(mining.available,mining.completedActionId);
  }
  function cancel({ actionId } = {}) {
    const currentId = pendingId || state.active?.actionId;
    if (actionId && currentId !== actionId) return false;
    if (!currentId) return false;
    remember(cancelledIds,currentId);
    settle(state.available);
    cancelRequest(currentId);
    return true;
  }
  async function start({ actionId } = {}) {
    if (typeof actionId !== 'string' || !actionId || pendingId || state.active || state.available&&!allowRepeat) return false;
    const startRevision=revision;
    const ticket = ++epoch; pendingId = actionId;
    state.status = 'starting'; state.progress = 0; state.phase = 'work'; changed();
    try {
      const result = await request({ action: 'start', actionId,...(allowRepeat?{collectCoin:true}:{}) });
      if (ticket !== epoch) { cancelRequest(actionId); return false; }
      const active = result?.mining?.active;
      if (result?.mining?.available === true&&(!allowRepeat||!active)) { settle(true); return false; }
      if (!active || active.actionId !== actionId || !Number.isFinite(active.startedAt) || !Number.isFinite(active.endsAt) || active.endsAt <= active.startedAt) throw new Error('채굴을 시작하지 못했어요. 바위 가까이에서 다시 시도해 주세요.');
      state.active = { ...active };
      if(revision===startRevision)state.available=result.mining.available===true;
      if (beginMining(active) === false) { cancel(); return false; }
      if(ticket!==epoch)return false;
      pendingId = null; state.status = 'active'; changed();
      return true;
    } catch (error) {
      if (ticket !== epoch) return false;
      cancel(); onError(error); return false;
    }
  }
  async function finish({ actionId } = {}) {
    if (!state.active || actionId !== state.active.actionId || state.status !== 'active') return false;
    const ticket = epoch;
    state.status = 'finishing'; state.progress = 1; state.phase = 'validate'; changed();
    try {
      const result = await request({ action: 'finish', actionId });
      const confirmed=result?.mining?.available===true&&!result.mining.active;
      if (ticket !== epoch) {if(confirmed)confirmReward(actionId);return state.available;}
      sync(result?.mining?{...result.mining,...(confirmed?{completedActionId:actionId}:{})}:undefined);
      if (state.active) throw new Error('확인을 마치지 못했어요. 잠시 뒤 다시 시도해 주세요.');
      return state.available;
    } catch (error) {
      if (ticket !== epoch) return rewardedIds.has(actionId)&&state.available;
      cancel(); onError(error); return false;
    }
  }
  function progress({ progress, phase } = {}) {
    if (state.status !== 'active' || !Number.isFinite(progress)) return;
    state.progress = Math.max(state.progress, Math.min(1, Math.max(0, progress)));
    if (['work', 'found', 'validate', 'complete'].includes(phase)) state.phase = phase;
    changed();
  }
  return { getState: snapshot, getRevision: () => revision, sync, start, finish, cancel, progress };
}
