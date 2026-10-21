import { PresenceCapacityError, PresenceLedger, PRESENCE_WINDOW_MS, presenceRequestStatus, readPresenceCookie } from './presence-core.ts';

// Narrow structural interfaces for the HTTP Durable Object API. No RPC or secrets.
interface SqlStorage {
  exec<T extends Record<string, unknown> = Record<string, unknown>>(query: string, ...bindings: (string | number)[]): Iterable<T>;
}
interface ObjectState {
  storage: { sql: SqlStorage; getAlarm(): Promise<number | null>; setAlarm(time: number): Promise<void> };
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
  private ctx: ObjectState;
  constructor(ctx: ObjectState) {
    this.ctx = ctx;
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS active_browsers (token TEXT PRIMARY KEY, lastSeen INTEGER NOT NULL) WITHOUT ROWID');
    ctx.storage.sql.exec('DELETE FROM active_browsers WHERE lastSeen <= ? OR lastSeen > ?', Date.now() - PRESENCE_WINDOW_MS, Date.now());
    this.ledger = new PresenceLedger(Array.from(ctx.storage.sql.exec<{ token: string; lastSeen: number }>('SELECT token, lastSeen FROM active_browsers')), () => crypto.randomUUID());
  }
  private expire(now: number) {
    for (const token of this.ledger.prune(now)) this.ctx.storage.sql.exec('DELETE FROM active_browsers WHERE token = ?', token);
  }
  async fetch(request: Request) {
    try {
      const now = Date.now();
      this.expire(now);
      const entry = this.ledger.touch(request.headers.get('x-presence-token') ?? undefined, now);
      this.ctx.storage.sql.exec('INSERT INTO active_browsers (token, lastSeen) VALUES (?, ?) ON CONFLICT(token) DO UPDATE SET lastSeen=excluded.lastSeen', entry.token, entry.lastSeen);
      if (await this.ctx.storage.getAlarm() === null) await this.ctx.storage.setAlarm(now + PRESENCE_WINDOW_MS);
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
    if (this.ledger.size) await this.ctx.storage.setAlarm(Date.now() + PRESENCE_WINDOW_MS);
  }
}

export default {
  async fetch(request: Request, env: PresenceEnv): Promise<Response> {
    if (new URL(request.url).pathname !== '/api/presence') return env.ASSETS.fetch(request);
    try {
      const status = await presenceRequestStatus(request);
      if (status) return unavailable(status);
      const token = readPresenceCookie(request.headers.get('Cookie'));
      // Forward only the ephemeral token. No IP, referrer, page URL or user text.
      const internal = new Request('https://presence.internal/heartbeat', { method: 'POST', headers: token ? { 'x-presence-token': token } : {} });
      return await env.PRESENCE.get(env.PRESENCE.idFromName('osey-active-browsers-v1')).fetch(internal);
    } catch { return unavailable(); }
  },
};
