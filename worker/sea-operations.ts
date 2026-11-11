import { isRoomId, nickname, readSeaJson, SeaError, seaBadge, seaFailure, seaJson, seaPose } from './sea-core.ts';

interface SqlStorage { exec<T extends Record<string, unknown> = Record<string, unknown>>(query: string, ...bindings: (string | number)[]): Iterable<T>; }
interface OperationsState { storage: { sql: SqlStorage; transactionSync<T>(callback: () => T): T }; }
export interface SeaOperationsEnv { SEA_ROOMS: { idFromName(name: string): unknown; get(id: unknown): { fetch(request: Request): Promise<Response> } }; }
type ReportStatus = 'pending' | 'reviewing' | 'resolved' | 'dismissed';
type ReportRow = { id: string; roomId: string; reporterId: string; targetId: string; targetNickname: string; reason: string; status: ReportStatus; createdAt: number; updatedAt: number };
type OperationRow = { id: string; operatorId: string; payload: string; receipt: string; createdAt: number };
type Action = { actionId: string; roomId: string; kind: 'restrict' | 'release' | 'lock' | 'unlock'; targetId?: string; durationMinutes?: number; reason: string; reportId?: string };
type Receipt = { actionId: string; kind: Action['kind']; targetId?: string; expiresAt: number | null; appliedAt: number };
const DAY = 86400000, PAGE = 50, REPORT_LIMIT = 10000, LOG_LIMIT = 20000, ROOM_LIMIT = 10000;
const HEX = /^[a-f0-9]{64}$/;
const REPORT_REASONS = ['spam', 'inappropriate-name', 'harassment', 'blocking', 'other'];
const ACTION_REASONS = ['safety', 'spam', 'inappropriate-name', 'blocking', 'review-complete'];
const STATUSES = ['pending', 'reviewing', 'resolved', 'dismissed'];
function keys(value: Record<string, unknown>, allowed: string[]) { if (Object.keys(value).some(key => !allowed.includes(key))) throw new SeaError(400, 'invalid_operations_payload'); }
function id(value: unknown): string { if (!isRoomId(value)) throw new SeaError(400, 'invalid_operations_id'); return value.toLowerCase(); }
function principal(value: unknown): value is string { return typeof value === 'string' && HEX.test(value); }
function epoch(value: unknown): value is number { return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0; }
function record(value: unknown): Record<string, unknown> { if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SeaError(503, 'temporarily_unavailable'); return value as Record<string, unknown>; }
function publicReport(row: ReportRow) { return { id: row.id, roomId: row.roomId, targetId: row.targetId, targetNickname: row.targetNickname, reason: row.reason, status: row.status, createdAt: row.createdAt, updatedAt: row.updatedAt }; }
function cursorParams(url: URL, statuses = false) {
  for (const key of url.searchParams.keys()) if (!(statuses ? ['status', 'cursor'] : ['cursor']).includes(key) || url.searchParams.getAll(key).length !== 1) throw new SeaError(400, 'invalid_operations_query');
  const status = url.searchParams.get('status');
  if (status !== null && !STATUSES.includes(status)) throw new SeaError(400, 'invalid_report_status');
  const raw = url.searchParams.get('cursor');
  if (raw === null) return { status, cursor: undefined };
  const match = /^(0|[1-9][0-9]{0,15})\.([a-f0-9-]{36})$/.exec(raw);
  if (!match || !epoch(Number(match[1])) || !isRoomId(match[2])) throw new SeaError(400, 'invalid_operations_cursor');
  return { status, cursor: { at: Number(match[1]), id: match[2] } };
}

/** Internal binding only: the gateway authenticates JWTs and replaces all actor headers. */
export class SeaOperations {
  private ctx: OperationsState;
  private env: SeaOperationsEnv;
  constructor(ctx: OperationsState, env: SeaOperationsEnv) {
    this.ctx = ctx; this.env = env;
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_ops_reports (id TEXT PRIMARY KEY, roomId TEXT NOT NULL, reporterId TEXT NOT NULL, targetId TEXT NOT NULL, targetNickname TEXT NOT NULL, reason TEXT NOT NULL, status TEXT NOT NULL, createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL) WITHOUT ROWID');
    ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS sea_ops_reports_order ON sea_ops_reports(createdAt DESC,id DESC)');
    ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS sea_ops_reports_status ON sea_ops_reports(status,createdAt DESC,id DESC)');
    ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS sea_ops_reports_room ON sea_ops_reports(roomId,createdAt DESC)');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_ops_rooms (roomId TEXT PRIMARY KEY, lastSeenAt INTEGER NOT NULL) WITHOUT ROWID');
    ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS sea_ops_rooms_order ON sea_ops_rooms(lastSeenAt DESC,roomId DESC)');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_ops_operations (id TEXT PRIMARY KEY, operatorId TEXT NOT NULL, payload TEXT NOT NULL, receipt TEXT NOT NULL, createdAt INTEGER NOT NULL) WITHOUT ROWID');
    ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS sea_ops_operations_age ON sea_ops_operations(createdAt,id)');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_ops_audit (id TEXT PRIMARY KEY, operatorId TEXT NOT NULL, action TEXT NOT NULL, roomId TEXT NOT NULL, targetId TEXT NOT NULL, reportId TEXT NOT NULL, reason TEXT NOT NULL, createdAt INTEGER NOT NULL, expiresAt INTEGER NOT NULL, result TEXT NOT NULL) WITHOUT ROWID');
    ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS sea_ops_audit_order ON sea_ops_audit(createdAt DESC,id DESC)');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_ops_failures (hour INTEGER NOT NULL, category TEXT NOT NULL, count INTEGER NOT NULL, lastAt INTEGER NOT NULL, PRIMARY KEY(hour,category)) WITHOUT ROWID');
  }
  private rows<T extends Record<string, unknown>>(query: string, ...values: (string | number)[]): T[] { return Array.from(this.ctx.storage.sql.exec<T>(query, ...values)); }
  private count(table: string) { return this.rows<{ count: number }>(`SELECT COUNT(*) AS count FROM ${table}`)[0].count; }
  private prune(now: number) {
    // These tables contain operations metadata only; room profiles and letters are never touched.
    this.ctx.storage.sql.exec('DELETE FROM sea_ops_reports WHERE createdAt < ?', now - 30 * DAY);
    this.ctx.storage.sql.exec('DELETE FROM sea_ops_audit WHERE createdAt < ?', now - 90 * DAY);
    // After this window, the room still prevents repeated effects through its
    // own receipt. A retry may create a fresh operations audit after expiration.
    this.ctx.storage.sql.exec("DELETE FROM sea_ops_operations WHERE createdAt < ? AND receipt <> ''", now - 90 * DAY);
    this.ctx.storage.sql.exec('DELETE FROM sea_ops_failures WHERE hour < ?', Math.floor(now / 3600000) - 167);
    this.ctx.storage.sql.exec('DELETE FROM sea_ops_rooms WHERE lastSeenAt < ? AND roomId NOT IN (SELECT roomId FROM sea_ops_reports)', now - 90 * DAY);
  }
  private touchRoom(roomId: string, now: number) {
    if (!this.rows('SELECT roomId FROM sea_ops_rooms WHERE roomId = ?', roomId).length && this.count('sea_ops_rooms') >= ROOM_LIMIT) throw new SeaError(503, 'operations_capacity');
    this.ctx.storage.sql.exec('INSERT INTO sea_ops_rooms(roomId,lastSeenAt) VALUES(?,?) ON CONFLICT(roomId) DO UPDATE SET lastSeenAt=MAX(lastSeenAt,excluded.lastSeenAt)', roomId, now);
  }
  private operation(actionId: string, actor: string, payload: string) {
    const saved = this.rows<OperationRow>('SELECT * FROM sea_ops_operations WHERE id = ?', actionId)[0];
    if (saved && (saved.operatorId !== actor || saved.payload !== payload)) throw new SeaError(409, 'action_mismatch');
    return saved;
  }
  private reserve(actionId: string, actor: string, payload: string, now: number) {
    const existing = this.operation(actionId, actor, payload);
    if (existing) return existing;
    // Preserve every receipt for 90 days and every pending operation indefinitely.
    // Reject new work at capacity before any room effect can occur.
    if (this.count('sea_ops_operations') >= LOG_LIMIT) throw new SeaError(503, 'operations_capacity');
    this.ctx.storage.sql.exec("INSERT INTO sea_ops_operations(id,operatorId,payload,receipt,createdAt) VALUES(?,?,?,'',?)", actionId, actor, payload, now);
    return undefined;
  }
  private audit(value: { id: string; operatorId: string; action: string; roomId: string; targetId?: string; reportId?: string; reason?: string; createdAt: number; expiresAt?: number | null }) {
    if (this.count('sea_ops_audit') >= LOG_LIMIT) throw new SeaError(503, 'operations_capacity');
    this.ctx.storage.sql.exec('INSERT INTO sea_ops_audit(id,operatorId,action,roomId,targetId,reportId,reason,createdAt,expiresAt,result) VALUES(?,?,?,?,?,?,?,?,?,?)', value.id, value.operatorId, value.action, value.roomId, value.targetId ?? '', value.reportId ?? '', value.reason ?? '', value.createdAt, value.expiresAt ?? 0, 'applied');
  }
  private async ingestReport(request: Request) {
    const body = await readSeaJson(request), now = Date.now();
    keys(body, ['id', 'roomId', 'reporterId', 'targetId', 'targetNickname', 'reason', 'createdAt']);
    const reportId = id(body.id), roomId = id(body.roomId);
    if (!principal(body.reporterId) || !principal(body.targetId) || typeof body.targetNickname !== 'string' || nickname(body.targetNickname, '') !== body.targetNickname || (typeof body.reason !== 'string' || !REPORT_REASONS.includes(body.reason)) || !epoch(body.createdAt) || body.createdAt > now || body.createdAt < now - 30 * DAY) throw new SeaError(400, 'invalid_report');
    const value = { id: reportId, roomId, reporterId: body.reporterId, targetId: body.targetId, targetNickname: body.targetNickname, reason: body.reason as string, createdAt: body.createdAt };
    this.ctx.storage.transactionSync(() => {
      this.prune(now);
      const old = this.rows<ReportRow>('SELECT * FROM sea_ops_reports WHERE id = ?', reportId)[0];
      if (old) {
        if (Object.entries(value).some(([key, field]) => old[key as keyof ReportRow] !== field)) throw new SeaError(409, 'report_mismatch');
        return;
      }
      if (this.count('sea_ops_reports') >= REPORT_LIMIT) throw new SeaError(429, 'report_capacity');
      this.touchRoom(roomId, now);
      this.ctx.storage.sql.exec('INSERT INTO sea_ops_reports(id,roomId,reporterId,targetId,targetNickname,reason,status,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?,?)', reportId, roomId, value.reporterId, value.targetId, value.targetNickname, value.reason, 'pending', value.createdAt, value.createdAt);
    });
    return seaJson({ reportId, status: 'received' });
  }
  private async ingestFailure(request: Request) {
    const body = await readSeaJson(request), now = Date.now();
    keys(body, ['roomId', 'category', 'status']);
    if ((typeof body.category !== 'string' || !['connection', 'boat-save', 'recovery'].includes(body.category)) || !Number.isInteger(body.status) || (body.status as number) < 500 || (body.status as number) > 599) throw new SeaError(400, 'invalid_failure');
    const roomId = body.roomId === undefined ? undefined : id(body.roomId);
    this.ctx.storage.transactionSync(() => {
      this.prune(now);
      if (roomId) this.touchRoom(roomId, now);
      this.ctx.storage.sql.exec('INSERT INTO sea_ops_failures(hour,category,count,lastAt) VALUES(?,?,1,?) ON CONFLICT(hour,category) DO UPDATE SET count=MIN(count+1,2147483647),lastAt=excluded.lastAt', Math.floor(now / 3600000), body.category as string, now);
    });
    return seaJson({ status: 'received' });
  }
  private reports(url: URL) {
    const { status, cursor } = cursorParams(url, true), where: string[] = [], values: (string | number)[] = [];
    if (status) { where.push('status = ?'); values.push(status); }
    if (cursor) { where.push('(createdAt < ? OR (createdAt = ? AND id < ?))'); values.push(cursor.at, cursor.at, cursor.id); }
    const rows = this.rows<ReportRow>(`SELECT * FROM sea_ops_reports${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY createdAt DESC,id DESC LIMIT 51`, ...values);
    const page = rows.slice(0, PAGE), last = page.at(-1);
    return seaJson({ reports: page.map(publicReport), nextCursor: rows.length > PAGE && last ? `${last.createdAt}.${last.id}` : null });
  }
  private rooms(url: URL) {
    const { cursor } = cursorParams(url);
    const rows = this.rows<{ roomId: string; lastSeenAt: number; reportCount: number; lastReportedAt: number }>(`SELECT r.roomId,r.lastSeenAt,COUNT(p.id) AS reportCount,COALESCE(MAX(p.createdAt),0) AS lastReportedAt FROM sea_ops_rooms r LEFT JOIN sea_ops_reports p ON p.roomId=r.roomId ${cursor ? 'WHERE (r.lastSeenAt < ? OR (r.lastSeenAt = ? AND r.roomId < ?))' : ''} GROUP BY r.roomId ORDER BY r.lastSeenAt DESC,r.roomId DESC LIMIT 51`, ...(cursor ? [cursor.at, cursor.at, cursor.id] : []));
    const page = rows.slice(0, PAGE), last = page.at(-1);
    return seaJson({ rooms: page.map(row => ({ roomId: row.roomId, reportCount: row.reportCount, lastReportedAt: row.lastReportedAt })), nextCursor: rows.length > PAGE && last ? `${last.lastSeenAt}.${last.roomId}` : null });
  }
  private audits(url: URL) {
    const { cursor } = cursorParams(url);
    const rows = this.rows<{ id: string; operatorId: string; action: string; roomId: string; targetId: string; reportId: string; reason: string; createdAt: number; expiresAt: number; result: string }>(`SELECT * FROM sea_ops_audit ${cursor ? 'WHERE (createdAt < ? OR (createdAt = ? AND id < ?))' : ''} ORDER BY createdAt DESC,id DESC LIMIT 51`, ...(cursor ? [cursor.at, cursor.at, cursor.id] : []));
    const page = rows.slice(0, PAGE), last = page.at(-1);
    return seaJson({ entries: page.map(row => ({ id: row.id, operatorId: row.operatorId, action: row.action, roomId: row.roomId, ...(row.targetId ? { targetId: row.targetId } : {}), ...(row.reportId ? { reportId: row.reportId } : {}), ...(row.reason ? { reason: row.reason } : {}), createdAt: row.createdAt, ...(row.expiresAt ? { expiresAt: row.expiresAt } : {}), result: row.result })), nextCursor: rows.length > PAGE && last ? `${last.createdAt}.${last.id}` : null });
  }
  private overview() {
    const statuses = this.rows<{ status: string; count: number }>('SELECT status,COUNT(*) AS count FROM sea_ops_reports GROUP BY status');
    const count = (status: string) => statuses.find(row => row.status === status)?.count ?? 0;
    return seaJson({ counts: { pending: count('pending'), reviewing: count('reviewing'), resolved: count('resolved'), rooms: this.count('sea_ops_rooms') }, failures: this.rows('SELECT category,SUM(count) AS count,MAX(lastAt) AS lastAt FROM sea_ops_failures GROUP BY category ORDER BY category'), updatedAt: Date.now() });
  }
  private async reportStatus(request: Request, reportId: string, actor: string) {
    const body = await readSeaJson(request);
    keys(body, ['actionId', 'status']);
    const actionId = id(body.actionId);
    if ((typeof body.status !== 'string' || !['reviewing', 'resolved', 'dismissed'].includes(body.status))) throw new SeaError(400, 'invalid_report_status');
    const payload = JSON.stringify({ kind: 'report-status', reportId, status: body.status }), now = Date.now();
    const receipt = this.ctx.storage.transactionSync(() => {
      const old = this.operation(actionId, actor, payload);
      if (old?.receipt) return JSON.parse(old.receipt);
      const report = this.rows<ReportRow>('SELECT * FROM sea_ops_reports WHERE id = ?', reportId)[0];
      if (!report) throw new SeaError(404, 'report_not_found');
      if (!['pending', 'reviewing'].includes(report.status) || report.status === body.status) throw new SeaError(409, 'report_status_conflict');
      this.reserve(actionId, actor, payload, now);
      this.ctx.storage.sql.exec('UPDATE sea_ops_reports SET status = ?,updatedAt = ? WHERE id = ?', body.status as string, now, reportId);
      this.audit({ id: actionId, operatorId: actor, action: `report-${body.status}`, roomId: report.roomId, targetId: report.targetId, reportId, createdAt: now });
      const result = { reportId, status: body.status, updatedAt: now };
      this.ctx.storage.sql.exec('UPDATE sea_ops_operations SET receipt = ? WHERE id = ?', JSON.stringify(result), actionId);
      return result;
    });
    return seaJson(receipt);
  }
  private parseAction(body: Record<string, unknown>): Action {
    keys(body, ['actionId', 'roomId', 'kind', 'targetId', 'durationMinutes', 'reason', 'reportId']);
    const actionId = id(body.actionId), roomId = id(body.roomId);
    if ((typeof body.kind !== 'string' || !['restrict', 'release', 'lock', 'unlock'].includes(body.kind)) || (typeof body.reason !== 'string' || !ACTION_REASONS.includes(body.reason))) throw new SeaError(400, 'invalid_moderation_action');
    const targeted = body.kind === 'restrict' || body.kind === 'release', timed = body.kind === 'restrict' || body.kind === 'lock';
    if ((targeted ? !principal(body.targetId) : body.targetId !== undefined) || (timed ? ![15, 60, 1440].includes(body.durationMinutes as number) : body.durationMinutes !== undefined)) throw new SeaError(400, 'invalid_moderation_action');
    return { actionId, roomId, kind: body.kind as Action['kind'], ...(targeted ? { targetId: body.targetId as string } : {}), ...(timed ? { durationMinutes: body.durationMinutes as number } : {}), reason: body.reason as string, ...(body.reportId !== undefined ? { reportId: id(body.reportId) } : {}) };
  }
  private async applyAction(request: Request, actor: string) {
    const action = this.parseAction(await readSeaJson(request)), payload = JSON.stringify(action), now = Date.now();
    const old = this.ctx.storage.transactionSync(() => {
      const previous = this.operation(action.actionId, actor, payload);
      if (previous) return previous;
      if (action.reportId) {
        const report = this.rows<ReportRow>('SELECT * FROM sea_ops_reports WHERE id = ?', action.reportId)[0];
        if (!report || report.roomId !== action.roomId || (action.targetId && report.targetId !== action.targetId)) throw new SeaError(404, 'report_not_found');
      }
      this.touchRoom(action.roomId, now);
      return this.reserve(action.actionId, actor, payload, now);
    });
    if (old?.receipt) return seaJson(JSON.parse(old.receipt));
    const { roomId, reportId, ...roomAction } = action;
    let result: Receipt;
    try {
      const response = await this.env.SEA_ROOMS.get(this.env.SEA_ROOMS.idFromName(roomId)).fetch(new Request('https://sea-room.internal/operator/action', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-sea-operator-id': actor }, body: JSON.stringify(roomAction) }));
      if (!response.ok) return seaFailure(response.status >= 400 && response.status < 500 ? response.status : 503, 'operator_action_failed');
      const body = record(await response.json());
      const timed = action.kind === 'restrict' || action.kind === 'lock';
      if (body.actionId !== action.actionId || body.kind !== action.kind || (action.targetId ? !principal(body.targetId) : body.targetId !== undefined) || !epoch(body.appliedAt) || body.appliedAt > Date.now() || (timed ? !epoch(body.expiresAt) || body.expiresAt <= body.appliedAt : body.expiresAt !== null)) throw new Error('invalid room receipt');
      result = { actionId: action.actionId, kind: action.kind, ...(action.targetId ? { targetId: body.targetId as string } : {}), expiresAt: body.expiresAt as number | null, appliedAt: body.appliedAt };
    } catch { return seaFailure(503, 'temporarily_unavailable'); }
    const receipt = this.ctx.storage.transactionSync(() => {
      const current = this.operation(action.actionId, actor, payload);
      if (current?.receipt) return JSON.parse(current.receipt);
      if (!current) throw new SeaError(503, 'temporarily_unavailable');
      const completedAt = Date.now();
      this.touchRoom(roomId, completedAt);
      this.audit({ id: action.actionId, operatorId: actor, action: action.kind, roomId, targetId: result.targetId, reportId, reason: action.reason, createdAt: completedAt, expiresAt: result.expiresAt });
      this.ctx.storage.sql.exec('UPDATE sea_ops_operations SET receipt = ?,createdAt = ? WHERE id = ?', JSON.stringify(result), completedAt, action.actionId);
      return result;
    });
    return seaJson(receipt);
  }
  private async roomSummary(roomId: string, actor: string) {
    if (!this.rows('SELECT roomId FROM sea_ops_rooms WHERE roomId = ?', roomId).length) throw new SeaError(404, 'room_not_found');
    try {
      const response = await this.env.SEA_ROOMS.get(this.env.SEA_ROOMS.idFromName(roomId)).fetch(new Request('https://sea-room.internal/operator/summary', { headers: { 'x-sea-operator-id': actor } }));
      if (!response.ok) throw new Error('summary unavailable');
      const value = record(await response.json());
      if (!Number.isInteger(value.connections) || (value.connections as number) < 0 || (value.connections as number) > 24 || value.limit !== 24 || (value.lockedUntil !== null && !epoch(value.lockedUntil)) || !Array.isArray(value.players) || value.players.length > 24 || !Array.isArray(value.restrictions) || value.restrictions.length > 2048) throw new Error('invalid summary');
      const players = value.players.map(raw => {
        const player = record(raw), pose = seaPose(player);
        if (!principal(player.id) || typeof player.nickname !== 'string' || nickname(player.nickname, '') !== player.nickname || (typeof player.gender !== 'string' || !['male', 'female'].includes(player.gender)) || (typeof player.color !== 'string' || !['cream', 'blue', 'rose', 'mint'].includes(player.color)) || typeof player.badge !== 'string' || !pose) throw new Error('invalid player');
        return { id: player.id, nickname: player.nickname, gender: player.gender, color: player.color, badge: seaBadge(player.badge, player.id), ...pose };
      });
      const restrictions = value.restrictions.map(raw => {
        const restriction = record(raw);
        if (!principal(restriction.targetId) || !epoch(restriction.expiresAt) || (typeof restriction.reason !== 'string' || !ACTION_REASONS.includes(restriction.reason))) throw new Error('invalid restriction');
        return { targetId: restriction.targetId, expiresAt: restriction.expiresAt, reason: restriction.reason };
      });
      return seaJson({ roomId, connections: value.connections, limit: 24, lockedUntil: value.lockedUntil, players, restrictions });
    } catch { return seaFailure(503, 'temporarily_unavailable'); }
  }
  async fetch(request: Request): Promise<Response> {
    try {
      const url = new URL(request.url), path = url.pathname;
      if (path.startsWith('/ingest/')) {
        if (request.headers.get('x-sea-source') !== 'room-gateway') return seaFailure(403, 'ingest_forbidden');
        if (request.method === 'POST' && path === '/ingest/report') return await this.ingestReport(request);
        if (request.method === 'POST' && path === '/ingest/failure') return await this.ingestFailure(request);
        return seaFailure(404, 'operations_not_found');
      }
      const actor = request.headers.get('x-sea-operator-id');
      if (!principal(actor)) return seaFailure(403, 'operator_required');
      this.ctx.storage.transactionSync(() => this.prune(Date.now()));
      if (request.method === 'GET' && path === '/reports') return this.reports(url);
      if (request.method === 'GET' && path === '/rooms') return this.rooms(url);
      if (request.method === 'GET' && path === '/audit') return this.audits(url);
      if (url.search) throw new SeaError(400, 'invalid_operations_query');
      if (request.method === 'GET' && path === '/overview') return this.overview();
      if (request.method === 'POST' && path === '/actions') return await this.applyAction(request, actor);
      const room = /^\/rooms\/([^/]+)$/.exec(path), report = /^\/reports\/([^/]+)$/.exec(path);
      if (request.method === 'GET' && room && isRoomId(room[1])) return await this.roomSummary(room[1].toLowerCase(), actor);
      if (request.method === 'PATCH' && report && isRoomId(report[1])) return await this.reportStatus(request, report[1].toLowerCase(), actor);
      return seaFailure(404, 'operations_not_found');
    } catch (error) { return error instanceof SeaError ? seaFailure(error.status, error.message) : seaFailure(503, 'temporarily_unavailable'); }
  }
}
