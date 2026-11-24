import { SLED_RACE } from './sled-race.js';
import { readSledChallenge } from './sled-records.js';
import { formatSledRecordTime } from './sled-records-ui.js';

const HEX = /^[a-f0-9]{32}$/;
const integer = value => Number.isSafeInteger(value) && value >= 0;
const time = value => Number.isSafeInteger(value) && value > 0 && value <= SLED_RACE.maxMs - SLED_RACE.goMs;
const date = value => integer(value) && value <= 8640000000000000;
export function readSledInbox(value) {
  if (!value || !integer(value.revision) || !Array.isArray(value.entries) || value.entries.length > 32) return null;
  const entries = [], ids = new Set();
  for (const entry of value.entries) {
    if (!entry || typeof entry.id !== 'string' || !HEX.test(entry.id) || ids.has(entry.id) || !integer(entry.version) || entry.version < 1 ||
      typeof entry.challengerNickname !== 'string' || !entry.challengerNickname.trim() || [...entry.challengerNickname].length > 16 || /[\u0000-\u001f\u007f]/.test(entry.challengerNickname) ||
      !time(entry.targetTimeMs) || !time(entry.timeMs) || entry.deltaMs !== entry.timeMs - entry.targetTimeMs ||
      !date(entry.completedAt) || !date(entry.expiresAt) || entry.expiresAt <= entry.completedAt || typeof entry.unread !== 'boolean') return null;
    ids.add(entry.id);
    entries.push({ id: entry.id, version: entry.version, challengerNickname: entry.challengerNickname, targetTimeMs: entry.targetTimeMs,
      timeMs: entry.timeMs, deltaMs: entry.deltaMs, completedAt: entry.completedAt, expiresAt: entry.expiresAt, unread: entry.unread });
  }
  const unreadCount = entries.filter(entry => entry.unread).length;
  if (value.unreadCount !== unreadCount || (entries.length && value.revision === 0)) return null;
  return { revision: value.revision, unreadCount, entries };
}
const copyInbox = value => ({ ...value, entries: value.entries.map(entry => ({ ...entry })) });
const errors = {
  sled_result_missing: '이 결과를 더 이상 찾을 수 없어요. 결과함을 새로 불러와 주세요.',
  sled_result_changed: '친구가 새 기록을 남겼어요. 최신 결과에서 다시 눌러 주세요.',
  sled_counter_limit: '지금은 새 도전 링크를 더 만들 수 없어요. 기존 링크를 이용하거나 나중에 다시 시도해 주세요.',
  invalid_sled_action: '결과함을 다시 열어 주세요.',
  session_required: '비회원 기록을 다시 연결해 주세요. 새로고침 후 확인할 수 있어요.',
};
const friendlyError = error => errors[error?.code] || '도전 결과를 확인하지 못했어요. 잠시 후 다시 눌러 주세요.';

/** Private, monotonic state; an older request cannot resurrect unread receipts. */
export function createSledInboxController({ request, onChange = () => {}, onNotice = () => {} }) {
  let inbox = { revision: 0, unreadCount: 0, entries: [] }, status = 'pending', loading = false, busy = false, pendingId = null, error = '', destroyed = false, loadRevision = 0;
  const getState = () => ({ inbox: copyInbox(inbox), status, loading, busy, pendingId, error });
  const changed = () => { if (!destroyed) onChange(getState()); };
  function sync(value, { announce = false } = {}) {
    const next = readSledInbox(value);
    if (destroyed || !next || next.revision < inbox.revision) return false;
    const old = new Map(inbox.entries.map(entry => [entry.id, entry]));
    const fresh = next.entries.some(entry => entry.unread && (!old.has(entry.id) || old.get(entry.id).version < entry.version));
    inbox = next; status = 'ready'; changed();
    if (announce && fresh) onNotice(copyInbox(inbox));
    return true;
  }
  async function load() {
    if (destroyed) return false;
    const revision = ++loadRevision, current = inbox.revision;
    loading = true; error = ''; changed();
    try {
      const value = await request();
      if (destroyed || revision !== loadRevision) return false;
      if (!readSledInbox(value?.inbox)) throw Error('Invalid inbox');
      sync(value.inbox); return true;
    } catch (failure) {
      if (!destroyed && revision === loadRevision && current === inbox.revision) { error = friendlyError(failure); if (status !== 'ready') status = 'unavailable'; }
      return false;
    } finally { if (!destroyed && revision === loadRevision) { loading = false; changed(); } }
  }
  async function acknowledge() {
    if (destroyed || busy) return false;
    const receipts = inbox.entries.filter(entry => entry.unread).map(({ id, version }) => ({ id, version }));
    if (!receipts.length) return true;
    busy = true; pendingId = null; error = ''; changed();
    try {
      const value = await request({ action: 'ack-results', receipts });
      if (destroyed) return false;
      if (!readSledInbox(value?.inbox)) throw Error('Invalid inbox');
      sync(value.inbox); return true;
    } catch (failure) { if (!destroyed) error = friendlyError(failure); return false; }
    finally { if (!destroyed) { busy = false; changed(); } }
  }
  async function counter(id, version) {
    if (destroyed || busy || loading) return null;
    const entry = inbox.entries.find(entry => entry.id === id && entry.version === version);
    if (!entry) { error = errors.sled_result_changed; changed(); return null; }
    busy = true; pendingId = id; error = ''; changed();
    try {
      const value = await request({ action: 'counter-challenge', receiptId: id, version });
      if (destroyed) return null;
      if (!readSledInbox(value?.inbox)) throw Error('Invalid inbox');
      sync(value.inbox);
      if (!inbox.entries.some(entry => entry.id === id && entry.version === version)) { error = errors.sled_result_changed; return null; }
      const challenge = readSledChallenge(value.challenge);
      if (!challenge) throw Error('Invalid counter challenge');
      return challenge;
    } catch (failure) { if (!destroyed) error = friendlyError(failure); return null; }
    finally { if (!destroyed) { busy = false; pendingId = null; changed(); } }
  }
  return { getState, sync, load, acknowledge, counter, destroy() { destroyed = true; ++loadRevision; } };
}

/** Uses the existing shared sheet; no independent overlay or background action. */
export function renderSledInbox({ body, state, onCounter = () => {}, onAcknowledge = () => {}, onRetry = () => {}, canStart = true }) {
  const doc = body.ownerDocument;
  const node = (tag, className, text) => { const element = doc.createElement(tag); element.className = className; if (text !== undefined) element.textContent = text; return element; };
  const action = (kind, label, callback, disabled = false) => {
    const button = node('button', 'sea-sled-inbox-action', label); button.type = 'button'; button.dataset.inboxAction = kind; button.disabled = disabled;
    button.addEventListener('click', () => { if (!button.disabled) callback(); }); return button;
  };
  const section = node('section', 'sea-sled-inbox'); section.setAttribute('aria-label', '받은 썰매 도전 결과'); section.setAttribute('aria-busy', String(state.loading || state.busy));
  section.append(node('p', 'sea-sled-inbox-intro', '친구가 남긴 썰매 기록이에요. 이 기록에 도전해 다시 이어가 보세요.'));
  const top = node('div', 'sea-sled-inbox-summary');
  top.append(node('p', '', state.inbox.unreadCount ? '새 결과 ' + state.inbox.unreadCount + '개' : '받은 결과 ' + state.inbox.entries.length + '개'));
  if (state.inbox.unreadCount) { const ack = action('ack', state.busy && !state.pendingId ? '확인 중…' : '모두 확인', onAcknowledge, state.busy || state.loading); ack.id = 'sea-sled-inbox-ack'; top.append(ack); }
  section.append(top);
  if (state.loading) { const status = node('p', 'sea-sled-inbox-status', '도전 결과를 불러오고 있어요.'); status.setAttribute('role', 'status'); section.append(status); }
  if (state.error) { const error = node('p', 'sea-sled-inbox-error', state.error); error.setAttribute('role', 'alert'); section.append(error, action('retry', '결과 다시 불러오기', onRetry, state.busy || state.loading)); }
  if (!state.inbox.entries.length && !state.loading && !state.error) section.append(node('p', 'sea-sled-inbox-empty', '아직 받은 도전 결과가 없어요. 내 썰매 기록 링크를 친구에게 보내 보세요.'));
  for (const entry of state.inbox.entries) {
    const article = node('article', 'sea-sled-inbox-card'); article.dataset.receiptId = entry.id;
    const heading = node('div', 'sea-sled-inbox-heading'); heading.append(node('h3', '', entry.challengerNickname + '님의 도전'));
    if (entry.unread) heading.append(node('span', 'sea-sled-inbox-new', '새 결과'));
    const scores = node('dl', 'sea-sled-inbox-scores');
    for (const [label, value] of [['내가 보낸 기록', entry.targetTimeMs], ['친구의 기록', entry.timeMs]]) {
      const pair = node('div', ''); pair.append(node('dt', '', label), node('dd', '', formatSledRecordTime(value))); scores.append(pair);
    }
    const comparison = entry.deltaMs === 0 ? '내가 보낸 기록과 같아요.' : '내가 보낸 기록보다 ' + formatSledRecordTime(Math.abs(entry.deltaMs)) + (entry.deltaMs < 0 ? ' 빨랐어요.' : ' 늦었어요.');
    const stamp = new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(entry.completedAt));
    const button = action('counter', state.pendingId === entry.id ? '도전 준비 중…' : '이 기록에 도전', () => onCounter(entry.id, entry.version), state.busy || state.loading || !canStart);
    button.id = 'sea-sled-result-' + entry.id;
    article.append(heading, scores, node('p', 'sea-sled-inbox-comparison', comparison), node('p', 'sea-sled-inbox-date', stamp), button); section.append(article);
  }
  if (!canStart && state.inbox.entries.length) section.append(node('p', 'sea-sled-inbox-status', '해변에 다시 연결하면 이 기록에 도전할 수 있어요.'));
  section.append(node('p', 'sea-sled-inbox-retention', '최근 30일 동안 받은 결과를 최대 32개까지 보관해요. 같은 도전 링크에서 받은 결과는 친구별 최신 결과로 보여줘요.'));
  body.append(section);
}
