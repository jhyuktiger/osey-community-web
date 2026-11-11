import { EVENING_VARIANTS } from './evening-event.js';

const clock = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', hourCycle: 'h23',
});
const date = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'long' });
const postcardDate = memory => date.format(new Date(memory.date + 'T00:00:00+09:00'));

function paintPostcard(canvas, constellation) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width, height } = canvas;
  const horizon = height * .54;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#0c1834');
  sky.addColorStop(1, '#344f73');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizon);
  const ocean = ctx.createLinearGradient(0, horizon, 0, height);
  ocean.addColorStop(0, '#264763');
  ocean.addColorStop(1, '#0a2039');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, horizon, width, height - horizon);
  for (let i = 0; i < 62; i++) {
    ctx.fillStyle = i % 4 ? '#c6daff65' : '#ecf3ffc0';
    ctx.fillRect((i * .618034 % 1) * width, 7 + (i * .41421 % 1) * (horizon - 23), i % 4 ? 1.1 : 1.9, i % 4 ? 1.1 : 1.9);
  }
  ctx.fillStyle = '#172c45';
  ctx.beginPath();
  ctx.moveTo(0, horizon + 2);
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const island = Math.max(0, Math.sin(t * 20.9 + 1.2)) * (1 - Math.sin(Math.PI * t)) * 13;
    ctx.lineTo(width * t, horizon - island - 1.2 * Math.sin(t * 112));
  }
  ctx.lineTo(width, horizon + 2);
  ctx.closePath();
  ctx.fill();

  const points = constellation.stars.map(([x, y]) => [width * (.5 + x * 1.37), horizon * .50 - y * height * 1.16]);
  ctx.strokeStyle = '#c4e2ff96';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const [a, b] of constellation.lines) {
    ctx.moveTo(...points[a]);
    ctx.lineTo(...points[b]);
  }
  ctx.stroke();
  ctx.shadowColor = '#a0d7ff';
  ctx.shadowBlur = 9;
  for (const [index, [x, y]] of points.entries()) {
    ctx.fillStyle = '#f3fbff';
    ctx.beginPath();
    ctx.arc(x, y, index === 0 ? 3.4 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = ctx.shadowColor = constellation.color;
  ctx.shadowBlur = 6;
  for (let row = 0; row < 8; row++) {
    const t = (row + 1) / 9;
    const y = horizon + t ** 1.65 * (height - horizon);
    ctx.lineWidth = .55 + t * 2.4;
    for (let segment = 0; segment < 9; segment++) {
      const phase = row * 7.7 + segment * 2.3;
      const x = segment / 9 * width + (Math.sin(phase) + 1) * 13;
      const span = (12 + (Math.cos(phase * 1.5) + 1) * 22) * (.52 + t);
      ctx.globalAlpha = .27 + .43 * Math.sin(phase) ** 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + span * .52, y + Math.sin(phase) * (1 + 4 * t), x + span, y + Math.cos(phase) * 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

function renderPostcard({ body, footer, button, paragraph, memory }) {
  const document = body.ownerDocument;
  const variant = EVENING_VARIANTS[memory.variant];
  const card = document.createElement('figure');
  card.className = 'sea-evening-card';
  const art = document.createElement('canvas');
  art.width = 640;
  art.height = 318;
  art.setAttribute('aria-hidden', 'true');
  paintPostcard(art, variant);
  const caption = document.createElement('figcaption');
  caption.textContent = postcardDate(memory) + ' · ' + variant.label;
  card.append(art, caption);
  body.append(card, paragraph('같은 해변에서 두 여행자가 함께 남긴 엽서예요.'));
  const replay = button('evening-replay', '이날 풍경 다시 보기', 'sea-secondary');
  replay.dataset.eveningMemory = memory.id;
  body.append(replay);
  footer.append(button('evening-back', '저녁 바다로 돌아가기'));
  footer.hidden = false;
}

export function renderEveningPanel({ body, footer, button, paragraph, evening, nearby, connected, busy, error, memoryId }) {
  const { active, next } = evening.schedule;
  const memory = evening.memories.find(item => item.id === memoryId);
  if (memory && Object.hasOwn(EVENING_VARIANTS, memory.variant)) {
    renderPostcard({ body, footer, button, paragraph, memory });
    return;
  }
  const variant = EVENING_VARIANTS[(active || next).variant];
  const hasTonight = Boolean(active && evening.memories.some(item => item.date === active.date));
  const waiting = Boolean(active && evening.waitingUntil > evening.schedule.now);
  const intro = active
    ? '지금 전망대에서 빛나는 물결과 ' + variant.label + '를 볼 수 있어요.'
    : '한국 시간으로 매일 저녁 7시부터 다음 날 새벽 1시까지 물결이 빛나고 별자리가 떠요.';
  const time = active
    ? '한국 시간 ' + clock.format(active.endsAt) + '까지'
    : '다음 시작 · ' + clock.format(next.startsAt) + ' (한국 시간) · ' + variant.label;
  body.append(paragraph(intro), paragraph(time, 'sea-storage-note'));
  if (active && !hasTonight) {
    const detail = waiting
      ? '다른 여행자를 기다리고 있어요. 두 사람 모두 전망대에 있으면 같은 엽서가 저장돼요.'
      : !connected && nearby
        ? '해변에 다시 연결되면 친구와 엽서를 남길 수 있어요.'
        : '전망대에서 두 사람이 각각 엽서 남기기를 누르면 같은 엽서가 저장돼요.';
    const status = paragraph(detail, 'sea-note');
    if (waiting) status.setAttribute('role', 'status');
    body.append(status);
  }
  if (error) {
    const status = paragraph(error, 'sea-storage-note');
    status.setAttribute('role', 'alert');
    body.append(status);
  }
  body.append(button(active ? 'evening-view' : 'evening-preview', active ? '지금 풍경 보기' : '풍경 미리 보기', 'sea-secondary'));

  if (evening.memories.length) {
    const document = body.ownerDocument;
    const heading = document.createElement('h3');
    heading.className = 'sea-menu-label';
    heading.textContent = '함께 남긴 엽서';
    const list = document.createElement('div');
    list.className = 'sea-evening-memories';
    for (const item of evening.memories) {
      if (!Object.hasOwn(EVENING_VARIANTS, item.variant)) continue;
      const row = button('evening-open-memory', postcardDate(item) + ' · ' + EVENING_VARIANTS[item.variant].label, 'sea-menu-item sea-evening-memory');
      row.id = 'evening-memory-' + item.id;
      row.dataset.eveningMemory = item.id;
      list.append(row);
    }
    body.append(heading, list, paragraph('이 해변에서 함께 남긴 최근 12장을 볼 수 있어요.', 'sea-note'));
  }

  if (!nearby) footer.append(button('evening-route', '전망대로 걷기'));
  if (waiting) {
    const cancel = button('evening-leave', '엽서 대기 취소', 'sea-secondary');
    cancel.disabled = busy;
    footer.append(cancel);
  } else if (nearby && active && !hasTonight) {
    const join = button('evening-join', '친구와 엽서 남기기');
    join.disabled = busy || !connected;
    footer.append(join);
  }
  footer.hidden = !footer.children.length;
}
