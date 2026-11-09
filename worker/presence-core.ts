import { requestTrackingOptOut } from '../src/i18n/privacy-signals.ts';

export const PRESENCE_WINDOW_MS = 300_000;
export const PRESENCE_HEARTBEAT_MS = 180_000;
export type PresenceRecord = { token: string; lastSeen: number };
export class PresenceCapacityError extends Error {}

// Ephemeral browser activity, never a claim to identify individual people.
export class PresenceLedger {
  private records: Map<string, number>;
  private issueToken: () => string;
  private capacity: number;
  constructor(records: PresenceRecord[], issueToken: () => string, capacity = 1000) {
    this.records = new Map(records.map(record => [record.token, record.lastSeen]));
    this.issueToken = issueToken;
    this.capacity = capacity;
  }
  get size() { return this.records.size; }
  has(candidate: string | undefined, now: number): candidate is string {
    const lastSeen = candidate ? this.records.get(candidate) : undefined;
    return lastSeen !== undefined && lastSeen > now - PRESENCE_WINDOW_MS && lastSeen <= now;
  }
  prune(now: number) {
    const expired: string[] = [];
    for (const [token, lastSeen] of this.records) {
      if (lastSeen <= now - PRESENCE_WINDOW_MS || lastSeen > now) {
        expired.push(token);
        this.records.delete(token);
      }
    }
    return expired;
  }
  touch(candidate: string | undefined, now: number) {
    this.prune(now);
    const known = candidate && this.records.has(candidate);
    if (!known && this.records.size >= this.capacity) throw new PresenceCapacityError('presence capacity');
    const token = known ? candidate : this.issueToken();
    this.records.set(token, now);
    return { token, active: this.records.size, lastSeen: now };
  }
}

export async function presenceRequestStatus(request: Request): Promise<number> {
  if (request.method !== 'POST') return 405;
  const url = new URL(request.url);
  if (request.headers.get('Origin') !== url.origin || request.headers.get('Sec-Fetch-Site') === 'cross-site') return 403;
  if (requestTrackingOptOut(request)) return 204;
  if (url.search || Number(request.headers.get('Content-Length') ?? 0) > 0) return 400;
  if (request.body) {
    const reader = request.body.getReader();
    try {
      const { done, value } = await reader.read();
      if (!done || value?.byteLength) return 400;
    } finally { await reader.cancel().catch(() => {}); }
  }
  return 0;
}

export function readPresenceCookie(cookies: string | null): string | undefined {
  const matches = (cookies ?? '').split(';').map(value => value.trim()).filter(value => value.startsWith('osey_presence='));
  if (matches.length !== 1) return;
  const token = matches[0].slice('osey_presence='.length);
  return /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(token) ? token : undefined;
}
