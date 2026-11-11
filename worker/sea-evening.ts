import {
  eveningSchedule, isAtEveningLookout,
  type EveningMemory, type EveningOccurrence, type EveningState,
} from '../public/sea/evening-event.js';
import { SeaError, readSeaJson, seaFailure, seaJson, type SeaPlayer } from './sea-core.ts';

type Storage = {
  sql: { exec<T extends Record<string, unknown> = Record<string, unknown>>(query: string, ...values: (string | number)[]): Iterable<T> };
  transactionSync<T>(callback: () => T): T;
};
type Options = {
  canonicalId(id: string): string;
  livePlayer(id: string, now: number): SeaPlayer | undefined;
  assertWritable(id: string): void;
  notify(id: string, event: { type: 'evening-memory'; evening: EveningState }): void;
};
const WAIT_MS = 90_000;
const MEMORY_LIMIT = 12;

export class SeaEvening {
  private storage: Storage;
  private options: Options;

  constructor(storage: Storage, options: Options) {
    this.storage = storage;
    this.options = options;
    storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_evening_offers (ownerId TEXT PRIMARY KEY, expiresAt INTEGER NOT NULL) WITHOUT ROWID');
    storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_evening_memories (ownerId TEXT NOT NULL, date TEXT NOT NULL, id TEXT NOT NULL, variant TEXT NOT NULL, createdAt INTEGER NOT NULL, PRIMARY KEY (ownerId, date)) WITHOUT ROWID');
  }

  hasMemory(id: string) {
    return Array.from(this.storage.sql.exec('SELECT id FROM sea_evening_memories WHERE ownerId = ? LIMIT 1', id)).length > 0;
  }

  state(id: string, now = Date.now()): EveningState {
    const schedule = eveningSchedule(now);
    const waitingUntil = schedule.active
      ? Array.from(this.storage.sql.exec<{expiresAt: number}>('SELECT expiresAt FROM sea_evening_offers WHERE ownerId = ? AND expiresAt > ?', id, now))[0]?.expiresAt ?? null
      : null;
    const memories = Array.from(this.storage.sql.exec<EveningMemory>('SELECT id, date, variant, createdAt FROM sea_evening_memories WHERE ownerId = ? ORDER BY date DESC LIMIT ?', id, MEMORY_LIMIT));
    return { schedule, waitingUntil, memories };
  }

  private eligible(player: SeaPlayer | undefined): boolean {
    return Boolean(player && !player.moving && player.action !== 'jump' && isAtEveningLookout(player));
  }

  private canPair(id: string, now: number): boolean {
    if (this.options.canonicalId(id) !== id || !this.eligible(this.options.livePlayer(id, now))) return false;
    try { this.options.assertWritable(id); }
    catch (error) { if (error instanceof SeaError && error.status === 403) return false; throw error; }
    return true;
  }

  private join(id: string, active: EveningOccurrence, now: number): string | undefined {
    const sql = this.storage.sql;
    return this.storage.transactionSync(() => {
      if (Array.from(sql.exec('SELECT id FROM sea_evening_memories WHERE ownerId = ? AND date = ?', id, active.date)).length) return;
      const player = this.options.livePlayer(id, now);
      if (!player) throw new SeaError(409, 'evening_live_required');
      if (!this.eligible(player)) throw new SeaError(409, 'evening_distance');
      sql.exec('DELETE FROM sea_evening_offers WHERE expiresAt <= ?', now);
      const offers = sql.exec<{ownerId: string}>('SELECT ownerId FROM sea_evening_offers WHERE ownerId != ? ORDER BY expiresAt, ownerId', id);
      const peer = Array.from(offers).find(offer => this.canPair(offer.ownerId, now))?.ownerId;
      if (!peer) {
        // Retrying a pending request keeps its original deadline.
        sql.exec('INSERT INTO sea_evening_offers(ownerId, expiresAt) VALUES (?, ?) ON CONFLICT(ownerId) DO NOTHING', id, Math.min(now + WAIT_MS, active.endsAt));
        return;
      }

      const memoryId = crypto.randomUUID();
      for (const ownerId of [id, peer]) {
        sql.exec('INSERT INTO sea_evening_memories(ownerId, date, id, variant, createdAt) VALUES (?, ?, ?, ?, ?)', ownerId, active.date, memoryId, active.variant, now);
        sql.exec('DELETE FROM sea_evening_memories WHERE ownerId = ? AND date NOT IN (SELECT date FROM sea_evening_memories WHERE ownerId = ? ORDER BY date DESC LIMIT ?)', ownerId, ownerId, MEMORY_LIMIT);
        sql.exec('DELETE FROM sea_evening_offers WHERE ownerId = ?', ownerId);
      }
      return peer;
    });
  }

  async handle(request: Request, principalId: string): Promise<Response> {
    if (request.method === 'GET') return seaJson({ evening: this.state(this.options.canonicalId(principalId)) });
    if (request.method !== 'POST') return seaFailure(405, 'method_not_allowed');
    const body = await readSeaJson(request);
    if ((body.action !== 'join' && body.action !== 'leave') || Object.keys(body).length !== 1) throw new SeaError(400, 'invalid_evening_action');
    const id = this.options.canonicalId(principalId);
    const now = Date.now();
    if (body.action === 'leave') {
      this.storage.sql.exec('DELETE FROM sea_evening_offers WHERE ownerId = ?', id);
      return seaJson({ evening: this.state(id, now) });
    }
    this.options.assertWritable(id);
    const active = eveningSchedule(now).active;
    if (!active) throw new SeaError(409, 'evening_closed');
    const peer = this.join(id, active, now);
    const evening = this.state(id, now);
    if (peer) {
      this.options.notify(id, { type: 'evening-memory', evening });
      this.options.notify(peer, { type: 'evening-memory', evening: this.state(peer, now) });
    }
    return seaJson({ evening });
  }
}
