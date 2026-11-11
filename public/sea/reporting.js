export const REPORT_REASONS = Object.freeze([
  { id: 'spam', label: '반복 행동·스팸' },
  { id: 'inappropriate-name', label: '부적절한 이름' },
  { id: 'harassment', label: '괴롭힘' },
  { id: 'blocking', label: '이동 방해' },
  { id: 'other', label: '기타' },
].map(value => Object.freeze(value)));

/** Public preset reports only. A failed send retains its nonce and payload. */
export function createGuestReporter({ request, makeId = () => crypto.randomUUID(), onChange = () => {} }) {
  let draft = null, status = 'idle', error = null, busy = false, generation = 0, disposed = false;
  const getState = () => ({ status, error, busy, targetId: draft?.targetId || null, reason: draft?.reason || null });
  const changed = () => { if (!disposed) onChange(getState()); };
  function begin(targetId) {
    if (disposed || busy || typeof targetId !== 'string' || !/^[a-f0-9]{64}$/.test(targetId)) return false;
    generation++; draft = { reportId: makeId(), targetId, reason: null, payload: null }; status = 'editing'; error = null; changed(); return true;
  }
  function setReason(value) {
    if (disposed || !draft || busy || status !== 'editing' || !REPORT_REASONS.some(item => item.id === value)) return false;
    draft.reason = value; changed(); return true;
  }
  async function submit() {
    if (disposed || !draft || busy || status === 'received' || !REPORT_REASONS.some(value => value.id === draft.reason)) return false;
    const epoch = generation;
    draft.payload ||= Object.freeze({ reportId: draft.reportId, targetId: draft.targetId, reason: draft.reason });
    busy = true; status = 'sending'; error = null; changed();
    try {
      const result = await request(draft.payload);
      if (disposed || epoch !== generation) return false;
      if (result?.reportId !== draft.reportId || result?.status !== 'received') throw Error('신고 접수를 확인하지 못했어요. 같은 요청으로 다시 시도해 주세요.');
      status = 'received'; return true;
    } catch (value) {
      if (disposed || epoch !== generation) return false;
      status = 'error'; error = value instanceof Error ? value.message : '신고를 보내지 못했어요. 다시 시도해 주세요.'; return false;
    } finally { if (!disposed && epoch === generation) { busy = false; changed(); } }
  }
  function dispose() { disposed = true; generation++; draft = null; status = 'idle'; error = null; busy = false; }
  return { begin, setReason, submit, getState, dispose };
}
