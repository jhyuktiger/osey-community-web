import { PresenceCapacityError, PresenceLedger, PRESENCE_WINDOW_MS, presenceRequestStatus, readPresenceCookie } from './presence-core.ts';
import { UsageAggregates, readUsageRequest, nextUsageCleanup, type UsageStorage } from './usage-core.ts';
import { isUsageEvent } from '../src/i18n/usage-events.ts';
import { fetchMediaAsset } from './media-range.ts';
import { RequestAbuseGuard, networkClientKey, readNetworkClientKey, nextAbuseCleanup } from './abuse-core.ts';

// Narrow structural interfaces for the HTTP Durable Object API. No RPC or secrets.
interface SqlStorage {
  exec<T extends Record<string, unknown> = Record<string, unknown>>(query: string, ...bindings: (string | number)[]): Iterable<T>;
}
interface ObjectState {
  storage: UsageStorage & { sql: SqlStorage; getAlarm(): Promise<number | null>; setAlarm(time: number): Promise<void> };
  abort(reason: string): never;
}
interface PresenceEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
  PRESENCE: { idFromName(name: string): unknown; get(id: unknown): { fetch(request: Request): Promise<Response> } };
}
const responseHeaders = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
function unavailable(status = 503) {
  return Response.json({ available: false }, { status, headers: { ...responseHeaders, 'Retry-After': '600' } });
}
function rateLimited(retryAfter: number) {
  return new Response(null, { status: 429, headers: { ...responseHeaders, 'Retry-After': String(retryAfter) } });
}

// A single SQLite-backed object is supported on Workers Free. Static pages bypass it.
export class PresenceCounter {
  private ledger: PresenceLedger;
  private usage: UsageAggregates;
  private ctx: ObjectState;
  private abuse = new RequestAbuseGuard();
  constructor(ctx: ObjectState) {
    this.ctx = ctx;
    this.usage = new UsageAggregates(ctx.storage);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS active_browsers (token TEXT PRIMARY KEY, lastSeen INTEGER NOT NULL) WITHOUT ROWID');
    ctx.storage.sql.exec('DELETE FROM active_browsers WHERE lastSeen <= ? OR lastSeen > ?', Date.now() - PRESENCE_WINDOW_MS, Date.now());
    this.ledger = new PresenceLedger(Array.from(ctx.storage.sql.exec<{ token: string; lastSeen: number }>('SELECT token, lastSeen FROM active_browsers')), () => crypto.randomUUID());
  }
  private expire(now: number) {
    for (const token of this.ledger.prune(now)) this.ctx.storage.sql.exec('DELETE FROM active_browsers WHERE token = ?', token);
  }
  private async scheduleEarlier(time: number) {
    const current = await this.ctx.storage.getAlarm();
    if (current === null || current > time) await this.ctx.storage.setAlarm(time);
  }
  async fetch(request: Request) {
    if (new URL(request.url).pathname === '/usage') {
      try {
        const event: unknown = await request.json();
        if (!isUsageEvent(event)) return new Response(null, { status: 400, headers: responseHeaders });
        const now = Date.now();
        const key = readNetworkClientKey(request, now);
        if (!key) return unavailable();
        const retry = this.abuse.take(key, 'usage', now);
        if (retry) return rateLimited(retry);
        this.usage.record(event, now);
        await this.scheduleEarlier(Math.min(nextUsageCleanup(now), nextAbuseCleanup(now)));
        return new Response(null, { status: 204, headers: responseHeaders });
      } catch { return unavailable(); }
    }
    try {
      const now = Date.now();
      const candidate = request.headers.get('x-presence-token') ?? undefined;
      const known = this.ledger.has(candidate, now);
      const networkKey = readNetworkClientKey(request, now);
      // A valid existing cookie can keep heartbeating in non-edge/local runtimes;
      // it gets its own bounded allowance. Missing hints never issue new tokens.
      const key = networkKey ?? (known ? `cookie:${candidate}` : null);
      if (!key) return unavailable();
      const requestRetry = this.abuse.take(key, 'presence', now);
      if (requestRetry) return rateLimited(requestRetry);
      if (!known) {
        const newRetry = this.abuse.take(key, 'presence-new', now);
        if (newRetry) return rateLimited(newRetry);
      }
      this.expire(now);
      const entry = this.ledger.touch(candidate, now);
      this.ctx.storage.sql.exec('INSERT INTO active_browsers (token, lastSeen) VALUES (?, ?) ON CONFLICT(token) DO UPDATE SET lastSeen=excluded.lastSeen', entry.token, entry.lastSeen);
      await this.scheduleEarlier(Math.min(now + PRESENCE_WINDOW_MS, nextAbuseCleanup(now)));
      return Response.json({ available: true, active: entry.active, windowSeconds: 300 }, {
        headers: { ...responseHeaders, 'Set-Cookie': `osey_presence=${entry.token}; Max-Age=300; Path=/api/presence; Secure; HttpOnly; SameSite=Strict` },
      });
    } catch (error) {
      if (error instanceof PresenceCapacityError) return unavailable();
      // Never expose stale in-memory counts after a failed persistent write/quota.
      this.ctx.abort('Presence temporarily unavailable');
    }
  }
  async alarm() {
    const now = Date.now();
    this.expire(now);
    this.abuse.prune(now);
    const retainedUsage = this.usage.prune(now);
    const next = Math.min(this.ledger.size ? now + PRESENCE_WINDOW_MS : Infinity, retainedUsage ? nextUsageCleanup(now) : Infinity, this.abuse.size ? nextAbuseCleanup(now) : Infinity);
    if (Number.isFinite(next)) await this.ctx.storage.setAlarm(next);
  }
}

export default {
  async fetch(request: Request, env: PresenceEnv): Promise<Response> {
    const pathname = new URL(request.url).pathname;
    if (pathname !== '/api/presence' && pathname !== '/api/usage') return fetchMediaAsset(request, env.ASSETS);
    try {
      if (pathname === '/api/usage') {
        const { status, event } = await readUsageRequest(request);
        if (status) return new Response(null, { status, headers: { ...responseHeaders, ...(status === 405 ? { Allow: 'POST' } : {}) } });
        const key = await networkClientKey(request, Date.now());
        if (!key) return unavailable();
        const internal = new Request('https://presence.internal/usage', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-osey-client-key': key }, body: JSON.stringify(event) });
        return await env.PRESENCE.get(env.PRESENCE.idFromName('osey-active-browsers-v1')).fetch(internal);
      }
      const status = await presenceRequestStatus(request);
      if (status) return status === 204 ? new Response(null, { status: 204, headers: responseHeaders }) : unavailable(status);
      const token = readPresenceCookie(request.headers.get('Cookie'));
      const key = await networkClientKey(request, Date.now());
      // The edge address is hashed here and never forwarded or written to SQL.
      const internal = new Request('https://presence.internal/heartbeat', { method: 'POST', headers: { ...(token ? { 'x-presence-token': token } : {}), ...(key ? { 'x-osey-client-key': key } : {}) } });
      return await env.PRESENCE.get(env.PRESENCE.idFromName('osey-active-browsers-v1')).fetch(internal);
    } catch { return unavailable(); }
  },
};
