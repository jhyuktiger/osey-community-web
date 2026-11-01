import { PresenceCapacityError, PresenceLedger, PRESENCE_WINDOW_MS, presenceRequestStatus, readPresenceCookie } from './presence-core.ts';
import { UsageAggregates, readUsageRequest, nextUsageCleanup, type UsageStorage } from './usage-core.ts';
import { isUsageEvent } from '../src/i18n/usage-events.ts';
import { fetchMediaAsset } from './media-range.ts';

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

// A single SQLite-backed object is supported on Workers Free. Static pages bypass it.
export class PresenceCounter {
  private ledger: PresenceLedger;
  private usage: UsageAggregates;
  private ctx: ObjectState;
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
        this.usage.record(event, Date.now());
        await this.scheduleEarlier(nextUsageCleanup(Date.now()));
        return new Response(null, { status: 204, headers: responseHeaders });
      } catch { return unavailable(); }
    }
    try {
      const now = Date.now();
      this.expire(now);
      const entry = this.ledger.touch(request.headers.get('x-presence-token') ?? undefined, now);
      this.ctx.storage.sql.exec('INSERT INTO active_browsers (token, lastSeen) VALUES (?, ?) ON CONFLICT(token) DO UPDATE SET lastSeen=excluded.lastSeen', entry.token, entry.lastSeen);
      await this.scheduleEarlier(now + PRESENCE_WINDOW_MS);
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
    this.expire(Date.now());
    const retainedUsage = this.usage.prune(Date.now());
    if (this.ledger.size) await this.ctx.storage.setAlarm(Math.min(Date.now() + PRESENCE_WINDOW_MS, retainedUsage ? nextUsageCleanup(Date.now()) : Infinity));
    else if (retainedUsage) await this.ctx.storage.setAlarm(nextUsageCleanup(Date.now()));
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
        const internal = new Request('https://presence.internal/usage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(event) });
        return await env.PRESENCE.get(env.PRESENCE.idFromName('osey-active-browsers-v1')).fetch(internal);
      }
      const status = await presenceRequestStatus(request);
      if (status) return unavailable(status);
      const token = readPresenceCookie(request.headers.get('Cookie'));
      // Forward only the ephemeral token. No IP, referrer, page URL or user text.
      const internal = new Request('https://presence.internal/heartbeat', { method: 'POST', headers: token ? { 'x-presence-token': token } : {} });
      return await env.PRESENCE.get(env.PRESENCE.idFromName('osey-active-browsers-v1')).fetch(internal);
    } catch { return unavailable(); }
  },
};
