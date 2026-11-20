import { readSledChallenge, readSledRecord } from './sled-records.js';

export function formatSledRecordTime(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? (value / 1000).toFixed(3) + '초' : '미완주';
}

/** Append to the existing sheet so its focus, dismissal and footer stay shared. */
export function renderSledRecords({ body, footer, best: rawBest, challenge: rawChallenge, result, playerId, busy = false, onShare, onStart, onRetry, error = null }) {
  const doc = body.ownerDocument;
  const node = (tag, className, text) => {
    const element = doc.createElement(tag);
    element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const action = (name, label, callback, secondary = false) => {
    const element = node('button', secondary ? 'sea-secondary' : 'sea-primary', label);
    element.type = 'button';
    element.dataset.action = name;
    element.disabled = busy || typeof callback !== 'function';
    element.addEventListener('click', () => { if (!element.disabled) callback(); });
    return element;
  };
  const best = readSledRecord(rawBest), challenge = readSledChallenge(rawChallenge);
  const card = node('section', 'sea-sled-records');
  card.setAttribute('aria-label', '썰매 기록');
  const heading = node('div', 'sea-sled-record-heading');
  heading.append(node('h3', 'sea-menu-label', '내 최고 기록'), node('strong', 'sea-sled-record-time', best ? formatSledRecordTime(best.timeMs) : '아직 기록 없음'));
  card.append(heading);
  if (best) {
    card.append(node('p', 'sea-note', '이 해변에서 완주한 가장 빠른 기록이에요.'));
    card.append(action('sled-record-share', busy ? '기록 준비 중…' : '내 기록 도전 링크 만들기', onShare, true));
  } else {
    card.append(node('p', 'sea-note', '아직 완주 기록이 없어요. 한 번 끝까지 내려가면 기록이 저장돼요.'));
  }
  const ownResult = result?.results?.find(row => row.playerId === playerId);
  if (ownResult?.isPersonalBest === true && Number.isFinite(ownResult.timeMs)) {
    const notice = node('p', 'sea-sled-record-notice', '내 최고 기록을 새로 세웠어요.');
    notice.setAttribute('role', 'status');
    card.append(notice);
  }
  if (result?.ghost && ownResult && Number.isFinite(ownResult.timeMs) && Number.isFinite(result.ghost.deltaMs)) {
    const delta = result.ghost.deltaMs;
    card.append(node('p', 'sea-sled-record-comparison', delta === 0 ? '도전한 기록과 같은 기록이에요.' : '도전한 기록보다 ' + formatSledRecordTime(Math.abs(delta)) + (delta < 0 ? ' 빨랐어요.' : ' 늦었어요.')));
  }
  if (challenge) {
    const challengeCard = node('div', 'sea-sled-record-challenge');
    challengeCard.append(node('h3', 'sea-menu-label', challenge.isOwner ? '내 기록 도전' : '친구 기록 도전'), node('strong', 'sea-sled-record-time', formatSledRecordTime(challenge.record.timeMs)), node('p', 'sea-note', '저장된 주행과 함께 달려요. 반투명 캐릭터가 이전 경로를 보여 줘요.'), node('p', 'sea-note', '도전 링크는 만든 날부터 7일 동안 사용할 수 있어요.'));
    card.append(challengeCard);
    footer.append(action('sled-record-start', challenge.isOwner ? '내 기록과 달리기' : '친구 기록과 달리기', onStart));
    footer.hidden = false;
  }
  if (typeof error === 'string' && error) {
    const status = node('p', 'sea-note', error);
    status.setAttribute('role', 'alert');
    card.append(status);
    if (onRetry) card.append(action('sled-record-retry', '기록 다시 불러오기', onRetry, true));
  } else if (busy) {
    const status = node('p', 'sea-note', '기록을 확인하고 있어요.');
    status.setAttribute('role', 'status');
    card.append(status);
  }
  body.append(card);
}
