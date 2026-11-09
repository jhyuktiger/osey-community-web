export const ABUSE_WINDOW_MS = 300_000;
export const ABUSE_CLIENT_CAP = 4096;
export const USAGE_CLIENT_LIMIT = 600;
export const PRESENCE_NEW_CLIENT_LIMIT = 120;
export const PRESENCE_REQUEST_LIMIT = 1200;
export const nextAbuseCleanup = (now: number) => (Math.floor(now / ABUSE_WINDOW_MS) + 1) * ABUSE_WINDOW_MS;

function normalizedEdgeAddress(value: string | null): string | null {
  if (!value || value.length > 45) return null;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value)) {
    const parts = value.split('.');
    return parts.every(part => Number(part) <= 255 && String(Number(part)) === part) ? value : null;
  }
  if (!/^[a-f\d:.]+$/i.test(value) || !value.includes(':')) return null;
  try { return new URL(`https://[${value}]/`).hostname; } catch { return null; }
}

/** Cloudflare supplies this edge header; never substitute client-forwarded headers.
 * The digest rotates every five minutes. It is pseudonymous, not an identity or
 * a secret-salted anonymization scheme; neither raw address nor digest is logged.
 */
export async function networkClientKey(request: Request, now: number): Promise<string | null> {
  const address = normalizedEdgeAddress(request.headers.get('CF-Connecting-IP'));
  if (!address) return null;
  const window = Math.floor(now / ABUSE_WINDOW_MS);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`osey-abuse-v1:${window}:${address}`));
  return `${window}:${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')}`;
}

export function readNetworkClientKey(request: Request, now: number): string | null {
  const value = request.headers.get('x-osey-client-key');
  if (!value || !/^\d{1,12}:[a-f0-9]{64}$/.test(value)) return null;
  const window = Number(value.split(':', 1)[0]);
  const current = Math.floor(now / ABUSE_WINDOW_MS);
  // A Worker digest started just before a boundary may arrive in the next one.
  return window === current || window === current - 1 ? value : null;
}

type Allowance = { usage: number; presenceRequests: number; presenceNew: number };
type RequestKind = 'usage' | 'presence' | 'presence-new';

/** A bounded, nonpersistent burst guard in the existing SQLite-backed object.
 * Shared networks share allowance. Eviction/restarts reset this guard, and
 * distributed senders or window boundaries can still exhaust global quotas.
 */
export class RequestAbuseGuard {
  private window = -1;
  private clients = new Map<string, Allowance>();
  prune(now: number) {
    const window = Math.floor(now / ABUSE_WINDOW_MS);
    if (window !== this.window) { this.clients.clear(); this.window = window; }
  }
  get size() { return this.clients.size; }
  take(key: string, kind: RequestKind, now: number): number {
    this.prune(now);
    const retry = Math.max(1, Math.ceil((nextAbuseCleanup(now) - now) / 1000));
    let entry = this.clients.get(key);
    if (!entry) {
      if (this.clients.size >= ABUSE_CLIENT_CAP) return retry;
      entry = { usage: 0, presenceRequests: 0, presenceNew: 0 };
      this.clients.set(key, entry);
    }
    const field = kind === 'usage' ? 'usage' : kind === 'presence' ? 'presenceRequests' : 'presenceNew';
    const limit = kind === 'usage' ? USAGE_CLIENT_LIMIT : kind === 'presence' ? PRESENCE_REQUEST_LIMIT : PRESENCE_NEW_CLIENT_LIMIT;
    if (entry[field] >= limit) return retry;
    entry[field]++;
    return 0;
  }
}
