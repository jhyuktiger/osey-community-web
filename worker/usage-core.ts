import { isUsageEvent, type UsageEvent } from '../src/i18n/usage-events.ts';
import { requestTrackingOptOut } from '../src/i18n/privacy-signals.ts';

export const USAGE_DAILY_CAP = 10_000;
export const USAGE_BODY_BYTES = 256;
export const nextUsageCleanup = (now: number) => Math.floor(now / 86_400_000) * 86_400_000 + 86_400_000;
interface UsageSql {
  exec<T extends Record<string, unknown> = Record<string, unknown>>(query: string, ...bindings: (string | number)[]): Iterable<T>;
}
export interface UsageStorage { sql: UsageSql; transactionSync<T>(callback: () => T): T }

export class UsageAggregates {
  private storage: UsageStorage;
  private prunedDay: string | undefined;
  constructor(storage: UsageStorage) {
    this.storage = storage;
    storage.sql.exec('CREATE TABLE IF NOT EXISTS usage_daily (day TEXT PRIMARY KEY, accepted INTEGER NOT NULL, capped INTEGER NOT NULL CHECK(capped IN (0,1))) WITHOUT ROWID');
    storage.sql.exec('CREATE TABLE IF NOT EXISTS usage_counts (day TEXT NOT NULL, event TEXT NOT NULL, target TEXT NOT NULL, locale TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY(day,event,target,locale)) WITHOUT ROWID');
  }
  prune(now: number) {
    const day = new Date(now).toISOString().slice(0, 10);
    if (this.prunedDay !== day) {
      const cutoff = new Date(now - 89 * 86_400_000).toISOString().slice(0, 10);
      this.storage.transactionSync(() => {
        this.storage.sql.exec('DELETE FROM usage_counts WHERE day < ? OR day > ?', cutoff, day);
        this.storage.sql.exec('DELETE FROM usage_daily WHERE day < ? OR day > ?', cutoff, day);
      });
      this.prunedDay = day;
    }
    return Array.from(this.storage.sql.exec('SELECT day FROM usage_daily LIMIT 1')).length > 0;
  }
  record(event: UsageEvent, now: number) {
    const day = new Date(now).toISOString().slice(0, 10);
    const cutoff = new Date(now - 89 * 86_400_000).toISOString().slice(0, 10);
    const accepted = this.storage.transactionSync(() => {
      if (this.prunedDay !== day) {
        this.storage.sql.exec('DELETE FROM usage_counts WHERE day < ? OR day > ?', cutoff, day);
        this.storage.sql.exec('DELETE FROM usage_daily WHERE day < ? OR day > ?', cutoff, day);
      }
      const current = Array.from(this.storage.sql.exec<{ accepted: number }>('SELECT accepted FROM usage_daily WHERE day = ?', day))[0]?.accepted ?? 0;
      if (current >= USAGE_DAILY_CAP) return false;
      this.storage.sql.exec('INSERT INTO usage_counts (day,event,target,locale,count) VALUES (?,?,?,?,1) ON CONFLICT(day,event,target,locale) DO UPDATE SET count = count + 1', day, event.event, event.target, event.locale);
      this.storage.sql.exec('INSERT INTO usage_daily (day,accepted,capped) VALUES (?,?,?) ON CONFLICT(day) DO UPDATE SET accepted = excluded.accepted, capped = excluded.capped', day, current + 1, current + 1 === USAGE_DAILY_CAP ? 1 : 0);
      return true;
    });
    this.prunedDay = day;
    return accepted;
  }
}

// Read at most 256 bytes even when Content-Length is absent or misleading.
export async function readUsageRequest(request: Request): Promise<{ status: number; event?: UsageEvent }> {
  if (request.method !== 'POST') return { status: 405 };
  const url = new URL(request.url);
  if (request.headers.get('Origin') !== url.origin || request.headers.get('Sec-Fetch-Site') === 'cross-site') return { status: 403 };
  if (url.search) return { status: 400 };
  if (requestTrackingOptOut(request)) return { status: 204 };
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return { status: 415 };
  if (request.headers.has('Content-Encoding') && request.headers.get('Content-Encoding') !== 'identity') return { status: 415 };
  const length = Number(request.headers.get('Content-Length') ?? 0);
  if (!Number.isSafeInteger(length) || length < 0) return { status: 400 };
  if (length > USAGE_BODY_BYTES) return { status: 413 };
  if (!request.body) return { status: 400 };
  const reader = request.body.getReader();
  try {
    const bytes = new Uint8Array(USAGE_BODY_BYTES);
    let size = 0;
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      if (size + part.value.byteLength > USAGE_BODY_BYTES) return { status: 413 };
      bytes.set(part.value, size); size += part.value.byteLength;
    }
    const value: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, size)));
    return isUsageEvent(value) ? { status: 0, event: value } : { status: 400 };
  } catch { return { status: 400 }; }
  finally { await reader.cancel().catch(() => {}); }
}
