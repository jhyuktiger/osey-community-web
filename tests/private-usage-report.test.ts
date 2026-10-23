import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseUsageExport, summarizeUsage, renderUsageReport, writeUsageReport } from '../scripts/private-usage-report.ts';

const fixture = () => ({
  schemaVersion: 1,
  source: { kind: 'cloudflare-usage-sqlite', site: 'https://osey.app', exportedAtUtc: '2026-10-23T15:30:00.000Z' },
  currentUtcDay: '2026-10-23',
  daily: [{ day: '2026-10-22', accepted: 4, capped: 0 }, { day: '2026-10-23', accepted: 12, capped: 0 }],
  counts: [
    { day: '2026-10-22', event: 'video_complete', target: 'lgdE_U85d4I', locale: 'ko', count: 1 },
    { day: '2026-10-22', event: 'youtube_open', target: 'lgdE_U85d4I', locale: 'ko', count: 3 },
    { day: '2026-10-23', event: 'page_view', target: '/academy', locale: 'en', count: 5 },
    { day: '2026-10-23', event: 'learning_link', target: 'nodes:lesson:05', locale: 'ko', count: 3 },
    { day: '2026-10-23', event: 'video_start', target: 'lgdE_U85d4I', locale: 'ko', count: 2 },
    { day: '2026-10-23', event: 'inquiry_open', target: 'email', locale: 'ko', count: 2 },
  ],
});
type Fixture = ReturnType<typeof fixture>;

test('private summary keeps accepted actions distinct from people and retains missing UTC dates', () => {
  const data = parseUsageExport(fixture());
  const before = JSON.stringify(data);
  const summary = summarizeUsage(data);
  assert.equal(summary.from, '2026-10-17');
  assert.equal(summary.to, '2026-10-23');
  assert.equal(summary.acceptedActions, 16);
  assert.equal(summary.observedDays, 2);
  assert.deepEqual(summary.kpis, { page_view: 5, learning_link: 3, video_start: 2, inquiry_open: 2 });
  assert.equal(summary.days[0].actions, null);
  assert.equal(summary.days.at(-1)?.actions, 12);
  assert.equal(summary.days.at(-1)?.partial, true);
  assert.equal(summary.videos.find(row => row.id === 'lgdE_U85d4I')?.complete, 1);
  assert.equal(summary.videos.find(row => row.id === 'lgdE_U85d4I')?.external, 3);
  assert.equal(summary.topics.find(row => row.id === 'nodes')?.links, 3);
  assert.equal(summary.actions.reduce((total, row) => total + (row.count ?? 0), 0), 16);
  assert.equal(summary.actions.find(row => row.event === 'video_complete')?.count, 1);
  assert.equal(JSON.stringify(data), before);
});

test('empty export and explicitly observed zero day have different summaries', () => {
  const input = fixture(); input.daily = []; input.counts = [];
  const empty = summarizeUsage(parseUsageExport(input));
  assert.equal(empty.acceptedActions, null);
  assert.equal(empty.kpis.page_view, null);
  assert.ok(empty.days.every(day => day.actions === null));
  input.daily = [{ day: '2026-10-23', accepted: 0, capped: 0 }];
  const zero = summarizeUsage(parseUsageExport(input));
  assert.equal(zero.acceptedActions, 0);
  assert.equal(zero.kpis.page_view, 0);
  assert.equal(zero.days.at(-1)?.actions, 0);
});

test('capped dates stay explicit and source totals must agree with aggregate rows', () => {
  const input = fixture(); input.daily = [{ day: '2026-10-23', accepted: 10000, capped: 1 }];
  input.counts = [{ day: '2026-10-23', event: 'page_view', target: '/academy', locale: 'en', count: 10000 }];
  const summary = summarizeUsage(parseUsageExport(input));
  assert.deepEqual(summary.cappedDays, ['2026-10-23']);
  input.daily[0].accepted = 9999;
  assert.throws(() => parseUsageExport(input), /cap|total|합계/i);
});

test('private input rejects invalid dates, unexpected fields, duplicate rows and unsupported dimensions', () => {
  for (const mutate of [
    (v: Fixture) => { v.currentUtcDay = '2026-02-30'; },
    (v: Fixture) => { v.source.exportedAtUtc = 'yesterday'; },
    (v: Fixture) => { v.source.exportedAtUtc = '2026-10-23T24:00:00Z'; },
    (v: Fixture) => { Object.assign(v.source, { email: 'private@example.com' }); },
    (v: Fixture) => { Object.assign(v, { email: 'private@example.com' }); },
    (v: Fixture) => { v.counts[0].target = '<script>alert(1)</script>'; },
    (v: Fixture) => { v.counts[0].locale = 'unknown'; },
    (v: Fixture) => { v.counts[0].count = -1; },
    (v: Fixture) => { v.counts[0].count = 1.5; },
    (v: Fixture) => { v.counts[0].count = Number.MAX_SAFE_INTEGER + 1; },
    (v: Fixture) => { v.counts[0].day = '2026-10-24'; },
    (v: Fixture) => { v.counts[0].day = '2026-01-01'; },
    (v: Fixture) => { v.counts.push({ ...v.counts[0] }); },
    (v: Fixture) => { v.daily.push({ ...v.daily[0] }); },
    (v: Fixture) => { v.daily[0].accepted = 5; },
    (v: Fixture) => { Object.assign(v.source, { kind: 'unknown-export' }); },
    (v: Fixture) => { v.counts[0].count = 10001; },
    (v: Fixture) => { v.daily.shift(); },
    (v: Fixture) => { v.daily = Array.from({ length: 91 }, () => ({ ...v.daily[0] })); },
  ]) {
    const input = fixture(); mutate(input);
    assert.throws(() => parseUsageExport(input));
  }
});

test('as-of is explicit, bounded by source day and cannot silently include future events', () => {
  const input = parseUsageExport(fixture());
  const prior = summarizeUsage(input, '2026-10-22');
  assert.equal(prior.acceptedActions, 4);
  assert.equal(prior.days.at(-1)?.partial, false);
  assert.throws(() => summarizeUsage(input, '2026-10-24'), /as.of|date|day/i);
  assert.throws(() => summarizeUsage(input, '2026-02-30'), /as.of|date|day/i);
});

test('report is self-contained, honest and includes source/date/cap boundaries', () => {
  const html = renderUsageReport(summarizeUsage(parseUsageExport(fixture())));
  assert.match(html, /OSEY 이용 현황/);
  assert.match(html, /2026-10-17/);
  assert.match(html, /기록 없음/);
  assert.match(html, /UTC.*집계 중/);
  assert.match(html, /default-src 'none'/);
  assert.doesNotMatch(html, /<script\b|<link\b|<img\b|<iframe\b|https:\/\/[^< ]+\.js/i);
  assert.match(html, /고유 방문자|고유 인원/);
  assert.match(html, /전송 성공/);
  assert.match(html, /전체 행동별 집계/);
  const summary = summarizeUsage(parseUsageExport(fixture()));
  summary.videos[0].title = '<script>alert("private")</script> & text';
  assert.match(renderUsageReport(summary), /&lt;script&gt;alert\(&quot;private&quot;\)&lt;\/script&gt; &amp; text/);
  assert.match(renderUsageReport(summarizeUsage(parseUsageExport({ ...fixture(), daily: [], counts: [] }))), /저장된 집계가 없습니다/);
});

test('private writer rejects public paths, traversal, symlink exposure and input overwrite', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'osey-private-report-test-'));
  try {
    await fs.mkdir(path.join(root, 'private-reports'));
    await fs.mkdir(path.join(root, 'public'));
    const inputPath = path.join(root, 'private-reports', 'export.json');
    await fs.writeFile(inputPath, JSON.stringify(fixture()));
    const outputPath = path.join(root, 'private-reports', 'report.html');
    const result = await writeUsageReport({ inputPath, outputPath, projectRoot: root });
    assert.equal(result.summary.acceptedActions, 16);
    assert.match(await fs.readFile(outputPath, 'utf8'), /OSEY 이용 현황/);
    for (const forbidden of ['public/report.html', 'Public/report.html', 'out/report.html', 'src/app/report.html', 'licenses/report.html', 'deploy-artifacts/report.html', 'private-reports/../public/leak.html']) {
      await assert.rejects(writeUsageReport({ inputPath, outputPath: path.join(root, forbidden), projectRoot: root }), /private|public|deployment|expose|output/i);
    }
    await fs.symlink(path.join(root, 'public'), path.join(root, 'private-reports', 'redirect'));
    await assert.rejects(writeUsageReport({ inputPath, outputPath: path.join(root, 'private-reports', 'redirect', 'leak.html'), projectRoot: root }), /private|public|deployment|expose|output/i);
    await assert.rejects(writeUsageReport({ inputPath, outputPath: inputPath, projectRoot: root }), /same|input|overwrite/i);
    const hardlinkPath = path.join(root, 'private-reports', 'same-export.html');
    await fs.link(inputPath, hardlinkPath);
    await assert.rejects(writeUsageReport({ inputPath, outputPath: hardlinkPath, projectRoot: root }), /same|input|overwrite/i);
    assert.deepEqual(JSON.parse(await fs.readFile(inputPath, 'utf8')), fixture());
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
