import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { isUsageEvent, usageEventNames, usageTopicIds, type UsageEvent, type UsageEventName } from '../src/i18n/usage-events.ts';
import { LOCALES, localeNames } from '../src/i18n/locales.ts';
import { lessons } from '../src/data/academy.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import { youtubeVideoId } from '../src/lib/safety.ts';

export type UsageDaily = { day: string; accepted: number; capped: 0 | 1 };
export type UsageCount = UsageEvent & { day: string; count: number };
export type UsageExport = {
  schemaVersion: 1;
  source: { kind: 'cloudflare-usage-sqlite'; site: 'https://osey.app'; exportedAtUtc: string };
  currentUtcDay: string;
  daily: UsageDaily[];
  counts: UsageCount[];
};
export type UsageSummary = {
  source: UsageExport['source']; currentUtcDay: string; from: string; to: string;
  acceptedActions: number | null; observedDays: number; cappedDays: string[];
  kpis: Record<'page_view' | 'learning_link' | 'video_start' | 'inquiry_open', number | null>;
  actions: { event: UsageEventName; label: string; count: number | null }[];
  days: { day: string; actions: number | null; capped: boolean; partial: boolean }[];
  videos: { id: string; episode: string; title: string; start: number; complete: number; external: number }[];
  topics: { id: string; label: string; selected: number; links: number }[];
  locales: { id: string; label: string; actions: number }[];
  sourceRows: { counts: number; daily: number };
};
const DAY_MS = 86_400_000;
const CAP = 10_000;
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const topicNames: Record<string, string> = { overview: '프로젝트 이해', nodes: '노드', ods: 'ODS', staking: '스테이킹', rewards: '추천·VIP 보상', oneai: 'OneAI' };
const eventNames: Record<UsageEventName, string> = { page_view: '페이지 진입', learning_topic: '학습 주제 선택', learning_link: '학습 링크 클릭', youtube_open: 'YouTube 외부 열기', video_start: '영상 재생 시작', video_complete: '영상 종료 신호', next_lesson: '다음 편 링크 클릭', read_mark: '읽음 표시', inquiry_open: '문의 양식·이메일 링크 열기', source_compare_open: '자료 변경 비교 열기' };

function object(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${label}: object required`);
  const record = value as Record<string, unknown>;
  if (Object.keys(record).sort().join(',') !== [...keys].sort().join(',')) throw new Error(`${label}: unsupported or missing fields`);
  return record;
}
function dayValue(value: unknown, label: string): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(`${value}T00:00:00.000Z`)) || new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) !== value) throw new Error(`${label}: invalid UTC date`);
  return value;
}
function shiftDay(day: string, delta: number): string { return new Date(Date.parse(`${day}T00:00:00.000Z`) + delta * DAY_MS).toISOString().slice(0, 10); }
function number(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > CAP) throw new Error(`${label}: count must be an integer between 0 and ${CAP}`);
  return value;
}

/** Strict allowlisted source input. No free-form user labels, URLs, identifiers or text. */
export function parseUsageExport(value: unknown): UsageExport {
  const record = object(value, ['schemaVersion', 'source', 'currentUtcDay', 'daily', 'counts'], 'export');
  if (record.schemaVersion !== 1) throw new Error('export: unsupported schema version');
  const source = object(record.source, ['kind', 'site', 'exportedAtUtc'], 'source');
  if (source.kind !== 'cloudflare-usage-sqlite' || source.site !== 'https://osey.app') throw new Error('source: existing OSEY Cloudflare aggregate export required');
  if (typeof source.exportedAtUtc !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(source.exportedAtUtc) || !Number.isFinite(Date.parse(source.exportedAtUtc))) throw new Error('source: invalid UTC export timestamp');
  dayValue(source.exportedAtUtc.slice(0, 10), 'source timestamp');
  if (new Date(source.exportedAtUtc).toISOString().slice(0, 19) !== source.exportedAtUtc.slice(0, 19)) throw new Error('source: invalid UTC export timestamp');
  const currentUtcDay = dayValue(record.currentUtcDay, 'current day');
  if (source.exportedAtUtc.slice(0, 10) !== currentUtcDay) throw new Error('source: export timestamp and current UTC day disagree');
  const cutoff = shiftDay(currentUtcDay, -89);
  if (!Array.isArray(record.daily) || record.daily.length > 90 || !Array.isArray(record.counts) || record.counts.length > 100_000) throw new Error('export: bounded daily/count arrays required');
  const dailyMap = new Map<string, UsageDaily>();
  for (const raw of record.daily) {
    const row = object(raw, ['day', 'accepted', 'capped'], 'daily row');
    const day = dayValue(row.day, 'daily day');
    if (day < cutoff || day > currentUtcDay || dailyMap.has(day)) throw new Error('daily row: duplicate or outside retained UTC date range');
    const accepted = number(row.accepted, 'accepted');
    if ((row.capped !== 0 && row.capped !== 1) || (row.capped === 1) !== (accepted === CAP)) throw new Error('daily row: cap marker and accepted total disagree');
    dailyMap.set(day, { day, accepted, capped: row.capped });
  }
  const tuples = new Set<string>(), totals = new Map<string, number>(), counts: UsageCount[] = [];
  for (const raw of record.counts) {
    const row = object(raw, ['day', 'event', 'target', 'locale', 'count'], 'count row');
    const day = dayValue(row.day, 'count day');
    const dimension = { event: row.event, target: row.target, locale: row.locale };
    if (!isUsageEvent(dimension)) throw new Error('count row: unsupported event/target/locale');
    if (day < cutoff || day > currentUtcDay || !dailyMap.has(day)) throw new Error('count row: outside retained date range or no daily source row');
    const count = number(row.count, 'count');
    const key = [day, dimension.event, dimension.target, dimension.locale].join('|');
    if (tuples.has(key)) throw new Error('count row: duplicate aggregate key');
    tuples.add(key);
    const total = (totals.get(day) || 0) + count;
    if (!Number.isSafeInteger(total) || total > CAP) throw new Error('count row: daily total exceeds collection cap');
    totals.set(day, total);
    counts.push({ day, ...dimension, count });
  }
  for (const daily of dailyMap.values()) if ((totals.get(daily.day) || 0) !== daily.accepted) throw new Error(`source totals disagree for ${daily.day}`);
  return { schemaVersion: 1, source: { kind: 'cloudflare-usage-sqlite', site: 'https://osey.app', exportedAtUtc: source.exportedAtUtc }, currentUtcDay, daily: [...dailyMap.values()].sort((a, b) => a.day.localeCompare(b.day)), counts: counts.sort((a, b) => [a.day, a.event, a.target, a.locale].join('|').localeCompare([b.day, b.event, b.target, b.locale].join('|'))) };
}

export function summarizeUsage(input: UsageExport, asOf = input.currentUtcDay): UsageSummary {
  // Revalidate exported callers too; rendering never trusts a type assertion.
  input = parseUsageExport(input);
  const to = dayValue(asOf, 'as-of day');
  if (to > input.currentUtcDay || to < shiftDay(input.currentUtcDay, -83)) throw new Error('as-of day must be within the retained complete seven-day window');
  const from = shiftDay(to, -6), rows = input.counts.filter(row => row.day >= from && row.day <= to);
  const daily = input.daily.filter(row => row.day >= from && row.day <= to), observed = daily.length;
  const sum = (event: string, target?: string) => rows.filter(row => row.event === event && (target === undefined || row.target === target)).reduce((total, row) => total + row.count, 0);
  const published = getPublishedVideos(lessons);
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = shiftDay(from, i), source = daily.find(row => row.day === day);
    return { day, actions: source?.accepted ?? null, capped: source?.capped === 1, partial: day === input.currentUtcDay };
  });
  return {
    source: input.source, currentUtcDay: input.currentUtcDay, from, to,
    acceptedActions: observed ? daily.reduce((n, row) => n + row.accepted, 0) : null,
    observedDays: observed, cappedDays: daily.filter(row => row.capped).map(row => row.day), days,
    kpis: { page_view: observed ? sum('page_view') : null, learning_link: observed ? sum('learning_link') : null, video_start: observed ? sum('video_start') : null, inquiry_open: observed ? sum('inquiry_open') : null },
    actions: usageEventNames.map(event => ({ event, label: eventNames[event], count: observed ? sum(event) : null })),
    videos: published.map(video => {
      const id = youtubeVideoId(video.youtubeUrl)!;
      return { id, episode: video.episodeLabel, title: video.shortTitle || video.title, start: sum('video_start', id), complete: sum('video_complete', id), external: sum('youtube_open', id) };
    }),
    topics: usageTopicIds.map(id => ({ id, label: topicNames[id], selected: sum('learning_topic', id), links: rows.filter(row => row.event === 'learning_link' && row.target.startsWith(`${id}:`)).reduce((n, row) => n + row.count, 0) })),
    locales: LOCALES.map(id => ({ id, label: localeNames[id], actions: rows.filter(row => row.locale === id).reduce((n, row) => n + row.count, 0) })).sort((a, b) => b.actions - a.actions || a.id.localeCompare(b.id)),
    sourceRows: { counts: input.counts.length, daily: input.daily.length },
  };
}

function esc(value: string | number): string { return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;'); }
const n = (value: number | null): string => value === null ? '—' : new Intl.NumberFormat('ko-KR').format(value);

export function renderUsageReport(summary: UsageSummary): string {
  const { from, to, observedDays, acceptedActions } = summary;
  const metric = (title: string, value: number | null, detail: string) => `<article class="metric"><span>${esc(title)}</span><strong>${n(value)}<small>${value === null ? '' : '건'}</small></strong><p>${esc(detail)}</p></article>`;
  const max = Math.max(1, ...summary.days.map(day => day.actions || 0));
  const chart = summary.days.map(day => `<div class="day"><span class="bar-value">${day.actions === null ? '미기록' : n(day.actions)}</span><div class="bar-space"><span class="bar ${day.actions === null ? 'missing' : ''}" style="height:${day.actions === null ? 100 : Math.max(0, day.actions / max * 100)}%"></span></div><span>${esc(day.day.slice(5).replace('-', '.'))}</span><small>${day.capped ? '상한 도달' : day.partial ? '집계 중' : day.actions === null ? '기록 없음' : 'UTC'}</small></div>`).join('');
  const table = (headers: string[], rows: (string | number)[][], labelled: string) => `<div class="table-wrap"><table aria-label="${esc(labelled)}"><thead><tr>${headers.map(header => `<th>${esc(header)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map((value, i) => `<${i ? 'td' : 'th'}${i ? '' : ' scope="row"'}>${esc(value)}</${i ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const noData = !observedDays ? '<p class="empty">선택 기간에 저장된 집계가 없습니다. 방문자가 없었다는 뜻은 아닙니다. 수집 설정·추적 거부·통신 상태를 별도로 확인하세요.</p>' : '';
  const caps = summary.cappedDays.length ? `<p class="notice"><strong>일별 수집 상한 도달</strong> ${summary.cappedDays.map(esc).join(', ')} — 하루 ${n(CAP)}건 이후 수집은 포함되지 않습니다.</p>` : '';
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>OSEY 이용 현황 · ${esc(from)}–${esc(to)}</title><style>
:root{color-scheme:light;--paper:#f7f6f1;--surface:#fffefa;--ink:#1b2735;--muted:#627080;--line:#d8dedf;--blue:#1755e8}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.65 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif}main{width:min(1160px,calc(100% - 64px));margin:42px auto}h1,h2,p{margin-top:0}h1{font-size:clamp(30px,4vw,44px);letter-spacing:-.055em;line-height:1.25;margin-bottom:12px}h2{font-size:20px;letter-spacing:-.035em;margin-bottom:16px}p{color:var(--muted)}.eyebrow{font-size:11px;font-weight:750;letter-spacing:.13em;color:var(--blue);margin-bottom:18px}.top{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;border-bottom:1px solid var(--ink);padding-bottom:24px}.stamp{font-size:13px;max-width:270px;text-align:right}.range{font-size:17px;margin:0}.summary{font-size:14px;margin:20px 0}.metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}.metric{padding:22px 20px;border:1px solid var(--line);background:var(--surface);border-radius:8px;min-width:0}.metric>span{font-size:14px}.metric strong{display:block;font-size:36px;line-height:1.2;margin:12px 0;letter-spacing:-.04em;font-variant-numeric:tabular-nums}.metric small{font-size:14px;font-weight:400;margin-left:5px}.metric p{font-size:12px;line-height:1.6;margin:0}section{margin-top:34px}.chart{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:18px;padding-top:5px}.day{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:13px;font-variant-numeric:tabular-nums}.bar-space{height:116px;width:100%;display:flex;align-items:flex-end;border-bottom:1px solid var(--line)}.bar{width:100%;background:var(--blue);border-radius:3px 3px 0 0;min-height:0}.bar.missing{background:repeating-linear-gradient(135deg,transparent,transparent 5px,#dfe4e6 5px,#dfe4e6 6px);border:1px dashed var(--line);border-bottom:0}.bar-value{font-size:12px;color:var(--muted)}.day small{font-size:11px;color:var(--muted)}.grid{display:grid;grid-template-columns:1fr 1fr;gap:28px}.grid>section{min-width:0}.table-wrap{max-width:100%;overflow-x:auto}table{width:100%;border-collapse:collapse;text-align:left;font-size:13px}thead{border-top:1px solid var(--ink);color:var(--muted)}th,td{padding:10px 8px;border-bottom:1px solid var(--line);vertical-align:top;overflow-wrap:anywhere}th{font-weight:500}td{font-variant-numeric:tabular-nums}th:first-child,td:first-child{padding-left:0}thead th:not(:first-child),tbody td{text-align:right}tbody th{font-weight:550}.fine{font-size:12px;line-height:1.8}.notice,.empty{padding:16px 18px;background:#eaf0ff;border-radius:6px;font-size:14px}.notice{color:var(--ink)}footer{border-top:1px solid var(--line);margin-top:34px;padding-top:20px;display:grid;grid-template-columns:1fr 1fr;gap:28px}footer p{font-size:12px;line-height:1.8;margin-bottom:8px}.source{overflow-wrap:anywhere}@media(max-width:650px){main{width:calc(100% - 36px);margin:26px auto}.top{display:block}.stamp{text-align:left;max-width:none;margin:16px 0 0}.metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.metric{padding:16px 14px}.metric strong{font-size:30px}.metric p{font-size:12px}.grid,footer{grid-template-columns:1fr;gap:0}.chart{gap:8px}.bar-space{height:96px}.day{font-size:12px}.day small{font-size:10px}h2{font-size:19px}table{font-size:12px}th,td{padding:9px 5px}.range{font-size:15px}.summary{font-size:13px}}@page{size:A4;margin:12mm}@media print{body{background:#fff}main{width:100%;margin:0;font-size:10px}.top{padding-bottom:14px}h1{font-size:26px}h2{font-size:16px}.metrics{gap:8px}.metric{padding:12px}.metric strong{font-size:26px}.metric p,.fine,footer p{font-size:9px}section{margin-top:22px}.bar-space{height:70px}.grid{gap:20px}table{font-size:10px}th,td{padding:6px 5px}footer{margin-top:20px;padding-top:12px;gap:20px}.metric,section,footer{break-inside:avoid}.bar,.notice,.empty{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><main>
<header class="top"><div><p class="eyebrow">OSEY COMMUNITY · PRIVATE OPERATIONS</p><h1>OSEY 이용 현황</h1><p class="range">${esc(from)} — ${esc(to)} <small>UTC · 최근 7일</small></p></div><p class="stamp">공개 사이트와 분리된 운영 검토 자료<br>원본 조회 ${esc(summary.source.exportedAtUtc.replace('T', ' ').replace('Z', ' UTC'))}</p></header>
<p class="summary">저장된 행동 <strong>${n(acceptedActions)}${acceptedActions === null ? '' : '건'}</strong> · 집계 기록이 있는 날짜 <strong>${observedDays}/7일</strong> · UTC 당일은 집계 중입니다</p>${noData}${caps}
<div class="metrics">${metric('페이지 진입', summary.kpis.page_view, '고정 페이지 경로 진입 기록')}${metric('학습 링크', summary.kpis.learning_link, '관심 주제의 학습 링크 클릭')}${metric('영상 재생 시작', summary.kpis.video_start, '플레이어의 실제 재생 시작 신호')}${metric('문의 경로 열기', summary.kpis.inquiry_open, '문의 양식 이동·이메일 링크 클릭')}</div>
<section><h2>날짜별 수집 행동</h2><div class="chart" role="img" aria-label="${esc(summary.days.map(day => `${day.day}: ${day.actions === null ? '기록 없음' : `${day.actions}건`}${day.capped ? ', 상한 도달' : ''}${day.partial ? ', 집계 중' : ''}`).join('; '))}">${chart}</div><p class="fine">기록 없음은 해당 날짜의 저장 행이 없다는 뜻입니다. 0건이나 방문자 0명으로 보완하지 않았습니다.</p></section>
<section><h2>영상별 이용 신호</h2>${table(['영상','시작','종료 신호','외부 열기'], summary.videos.map(video => [`EP.${video.episode} · ${video.title}`, n(observedDays ? video.start : null), n(observedDays ? video.complete : null), n(observedDays ? video.external : null)]), '영상별 이용 신호')}<p class="fine">종료 신호는 전체 구간 시청이나 수료 인증이 아닙니다. 외부 열기는 YouTube 링크 클릭이며 실제 재생과 구분합니다.</p></section>
<section><h2>전체 행동별 집계</h2>${table(['행동','저장 횟수'], summary.actions.map(action => [action.label, n(action.count)]), '전체 행동별 집계')}<p class="fine">위 4개 요약 카드는 전체 행동 중 일부입니다. 이 표의 횟수를 합하면 선택 기간의 저장된 행동 총계와 같습니다. 문의 링크 클릭은 이메일 앱 실행·작성·전송 성공을 확인하지 않습니다.</p></section>
<div class="grid"><section><h2>관심 주제별 행동</h2>${table(['주제','선택','학습 링크'], summary.topics.map(topic => [topic.label, n(observedDays ? topic.selected : null), n(observedDays ? topic.links : null)]), '주제별 수집 행동')}</section><section><h2>언어별 수집 행동</h2>${table(['페이지 언어','행동 횟수'], summary.locales.map(locale => [locale.label, n(observedDays ? locale.actions : null)]), '언어별 수집 행동')}</section></div>
<footer><div><p><strong>숫자의 범위</strong><br>횟수는 저장된 행동이며 고유 방문자 수가 아닙니다. 전환율·개인 여정·실제 시청 시간·문의 전송 성공은 계산하지 않습니다. 같은 사람이 여러 문서에서 만든 기록이나 자동화가 포함될 수 있습니다.</p><p>DNT/GPC, 차단·통신 오류·무료 한도 등에 따라 수집이 빠질 수 있습니다. 0은 해당 행동의 저장 기록이 없다는 뜻이며 실제 이용이 없었다는 증거가 아닙니다.</p></div><div><p class="source"><strong>출처와 정합성</strong><br>${esc(summary.source.site)} · 기존 Cloudflare 익명 집계<br>원본 ${n(summary.sourceRows.daily)}개 일별 행 / ${n(summary.sourceRows.counts)}개 행동별 행<br>원본 일별 합계와 행동별 합계의 일치 검증 완료</p><p>GA4·YouTube Studio의 방문·채널 지표와 별도 자료이며 합산하지 않습니다. 로그인·개인 식별 정보는 포함하지 않았으며, 이 파일은 사이트에 공개하지 않습니다.</p></div></footer>
</main></body></html>`;
}

const forbiddenDirectories = new Set(['public', 'out', 'out-pending', '.next', 'deploy-artifacts', 'src', 'licenses']);
function privateOutput(candidate: string, projectRoot: string) {
  const segments = path.relative(projectRoot, candidate).split(path.sep);
  if (segments.some(segment => forbiddenDirectories.has(segment.toLowerCase()))) throw new Error('Private report output must not expose data through a public/deployment/source directory');
}
async function resolvedProspective(candidate: string): Promise<string> {
  let existing = candidate;
  while (true) {
    try { await fs.lstat(existing); break; }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; const parent = path.dirname(existing); if (parent === existing) throw error; existing = parent; }
  }
  return path.resolve(await fs.realpath(existing), path.relative(existing, candidate));
}
export async function writeUsageReport({ inputPath, outputPath, asOf, projectRoot = ROOT }: { inputPath: string; outputPath: string; asOf?: string; projectRoot?: string }): Promise<{ outputPath: string; summary: UsageSummary }> {
  const root = await fs.realpath(projectRoot), input = await fs.realpath(path.resolve(root, inputPath)), output = path.resolve(root, outputPath);
  const resolved = await resolvedProspective(output);
  if (input === resolved) throw new Error('Refusing to overwrite the input export with the same output file');
  if (path.extname(output).toLowerCase() !== '.html') throw new Error('Private output must be an HTML file');
  privateOutput(output, root); privateOutput(resolved, root);
  const info = await fs.stat(input);
  if (!info.isFile() || info.size > 16 * 1024 * 1024) throw new Error('Input must be a bounded local JSON export (maximum16MiB)');
  const outputInfo = await fs.stat(output).catch(error => { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; return null; });
  if (outputInfo?.dev === info.dev && outputInfo.ino === info.ino) throw new Error('Refusing to overwrite the input export through the same linked file');
  const summary = summarizeUsage(parseUsageExport(JSON.parse(await fs.readFile(input, 'utf8'))), asOf);
  await fs.mkdir(path.dirname(output), { recursive: true, mode: 0o700 });
  // Resolve once more after creation so a pre-existing parent symlink cannot expose it.
  privateOutput(await resolvedProspective(output), root);
  await fs.writeFile(output, renderUsageReport(summary), { encoding: 'utf8', mode: 0o600 });
  await fs.chmod(output, 0o600);
  return { outputPath: output, summary };
}

if (import.meta.main) {
  try {
    const { values } = parseArgs({ options: { input: { type: 'string' }, output: { type: 'string' }, 'as-of': { type: 'string' } }, strict: true });
    if (!values.input || !values.output) throw new Error('Usage: --input private-export.json --output private-reports/report.html [--as-of YYYY-MM-DD]');
    const result = await writeUsageReport({ inputPath: values.input, outputPath: values.output, asOf: values['as-of'] });
    console.log(`Private report written: ${result.outputPath}`);
    console.log(`UTC ${result.summary.from}–${result.summary.to}; recorded days ${result.summary.observedDays}/7; accepted actions ${result.summary.acceptedActions ?? 'unobserved'}. No public upload or sharing performed.`);
  } catch (error) { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; }
}
