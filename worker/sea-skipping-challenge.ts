import { SeaError, isRoomId } from './sea-core.ts';
import {
  isSkippingChallengeToken, readChallengeThrow, type SkippingChallenge, type SkippingChallengeThrow,
} from '../public/sea/skipping-challenge.js';
import type { SkippingResult } from '../public/sea/skipping-rules.js';

interface ChallengeStorage {
  exec<T extends Record<string, unknown>>(query: string, ...bindings: (string | number)[]): Iterable<T>;
}

type CardRow = { token: string; ownerId: string; attemptId: string; original: string; expiresAt: number };
type PlayRow = { token: string; guestId: string; attemptId: string; response: string; completedAt: number };
const CARD_TTL_MS = 7 * 86400000;
const ROOM_CARD_LIMIT = 512;
const GUEST_CARD_LIMIT = 32;
const CARD_RECIPIENT_LIMIT = 16;

export class SkippingChallenges {
  private readonly sql: ChallengeStorage;

  constructor(sql: ChallengeStorage) {
    this.sql = sql;
    sql.exec('CREATE TABLE IF NOT EXISTS sea_skipping_challenges (token TEXT PRIMARY KEY, ownerId TEXT NOT NULL, attemptId TEXT NOT NULL UNIQUE, original TEXT NOT NULL, expiresAt INTEGER NOT NULL) WITHOUT ROWID');
    sql.exec('CREATE INDEX IF NOT EXISTS sea_skipping_challenges_owner ON sea_skipping_challenges(ownerId)');
    sql.exec('CREATE INDEX IF NOT EXISTS sea_skipping_challenges_expiry ON sea_skipping_challenges(expiresAt)');
    sql.exec("CREATE TABLE IF NOT EXISTS sea_skipping_challenge_plays (token TEXT NOT NULL, guestId TEXT NOT NULL, attemptId TEXT NOT NULL UNIQUE, response TEXT NOT NULL DEFAULT '', completedAt INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(token,guestId)) WITHOUT ROWID");
  }

  private first<T extends Record<string, unknown>>(query: string, ...bindings: (string | number)[]) {
    return Array.from(this.sql.exec<T>(query, ...bindings))[0];
  }

  private trimExpired(now: number) {
    this.sql.exec('DELETE FROM sea_skipping_challenge_plays WHERE token IN (SELECT token FROM sea_skipping_challenges WHERE expiresAt <= ?)', now);
    this.sql.exec('DELETE FROM sea_skipping_challenges WHERE expiresAt <= ?', now);
  }

  private card(token: unknown, now: number) {
    if (!isSkippingChallengeToken(token)) throw new SeaError(400, 'invalid_skipping_action');
    const card = this.first<CardRow>('SELECT * FROM sea_skipping_challenges WHERE token = ?', token);
    if (!card) throw new SeaError(404, 'skipping_challenge_missing');
    if (card.expiresAt <= now) throw new SeaError(410, 'skipping_challenge_expired');
    return card;
  }

  private ownPlay(token: string, id: string) {
    return this.first<PlayRow>('SELECT * FROM sea_skipping_challenge_plays WHERE token = ? AND guestId = ?', token, id);
  }

  private currentPlays(token: string, now: number) {
    return Array.from(this.sql.exec<PlayRow>(`SELECT p.* FROM sea_skipping_challenge_plays p
      LEFT JOIN sea_skipping_attempts a ON a.id = p.attemptId
      WHERE p.token = ? AND (p.response <> '' OR (a.status = 'ready' AND a.expiresAt > ?))
      ORDER BY p.completedAt DESC, p.attemptId`, token, now));
  }

  private original(card: CardRow): SkippingChallengeThrow {
    return JSON.parse(card.original) as SkippingChallengeThrow;
  }

  private view(card: CardRow, id: string, now: number): SkippingChallenge {
    const isOwner = card.ownerId === id;
    const plays = this.currentPlays(card.token, now);
    const play = isOwner
      ? plays.find(candidate => candidate.response)
      : plays.find(candidate => candidate.guestId === id);
    return {
      token: card.token,
      expiresAt: card.expiresAt,
      original: this.original(card),
      response: play?.response ? JSON.parse(play.response) as SkippingChallengeThrow : null,
      isOwner,
      canAttempt: !isOwner && !play?.response && (Boolean(play) || plays.length < CARD_RECIPIENT_LIMIT),
    };
  }

  /** Called inside the room's transaction, with an owned, committed receipt if available. */
  create(id: string, body: Record<string, unknown>, saved: SkippingResult | null, now: number): SkippingChallenge {
    if (!isRoomId(body.attemptId) || Object.keys(body).some(key => key !== 'action' && key !== 'attemptId')) {
      throw new SeaError(400, 'invalid_skipping_action');
    }
    const attemptId = body.attemptId.toLowerCase();
    this.trimExpired(now);
    const existing = this.first<CardRow>('SELECT * FROM sea_skipping_challenges WHERE ownerId = ? AND attemptId = ?', id, attemptId);
    if (existing) return this.view(existing, id, now);
    const original = readChallengeThrow(saved);
    if (!original || saved?.id !== attemptId || saved?.mode === 'challenge') {
      throw new SeaError(404, 'skipping_challenge_receipt_missing');
    }
    const total = this.first<{ count: number }>('SELECT COUNT(*) AS count FROM sea_skipping_challenges').count;
    const owned = this.first<{ count: number }>('SELECT COUNT(*) AS count FROM sea_skipping_challenges WHERE ownerId = ?', id).count;
    if (total >= ROOM_CARD_LIMIT || owned >= GUEST_CARD_LIMIT) throw new SeaError(409, 'skipping_challenge_limit');
    const token = crypto.randomUUID().replaceAll('-', '');
    const card = { token, ownerId: id, attemptId, original: JSON.stringify(original), expiresAt: now + CARD_TTL_MS };
    this.sql.exec('INSERT INTO sea_skipping_challenges(token,ownerId,attemptId,original,expiresAt) VALUES(?,?,?,?,?)', token, id, attemptId, card.original, card.expiresAt);
    return this.view(card, id, now);
  }

  read(id: string, body: Record<string, unknown>, now: number): SkippingChallenge {
    if (Object.keys(body).some(key => key !== 'action' && key !== 'token')) throw new SeaError(400, 'invalid_skipping_action');
    return this.view(this.card(body.token, now), id, now);
  }

  prepare(id: string, token: unknown, now: number) {
    const card = this.card(token, now);
    if (card.ownerId === id) throw new SeaError(409, 'skipping_challenge_owner');
    // Reclaim expired and legacy canceled reservations before the next one is written.
    this.sql.exec(`DELETE FROM sea_skipping_challenge_plays WHERE token = ? AND response = ''
      AND NOT EXISTS (SELECT 1 FROM sea_skipping_attempts a
        WHERE a.id = sea_skipping_challenge_plays.attemptId AND a.status = 'ready' AND a.expiresAt > ?)`, card.token, now);
    const plays = this.currentPlays(card.token, now);
    const play = plays.find(candidate => candidate.guestId === id);
    if (play?.response) throw new SeaError(409, 'skipping_challenge_complete');
    if (!play && plays.length >= CARD_RECIPIENT_LIMIT) throw new SeaError(409, 'skipping_challenge_limit');
    const { seed, version } = this.original(card);
    return { token: card.token, seed, version, expiresAt: card.expiresAt };
  }

  bind(attemptId: string, token: string, id: string) {
    this.sql.exec("INSERT INTO sea_skipping_challenge_plays(token,guestId,attemptId) VALUES(?,?,?) ON CONFLICT(token,guestId) DO UPDATE SET attemptId=excluded.attemptId WHERE response=''", token, id, attemptId);
  }

  release(attemptId: string) {
    this.sql.exec("DELETE FROM sea_skipping_challenge_plays WHERE attemptId = ? AND response = ''", attemptId);
  }

  tokenForAttempt(attemptId: string) {
    return this.first<Pick<PlayRow, 'token'>>('SELECT token FROM sea_skipping_challenge_plays WHERE attemptId = ?', attemptId)?.token;
  }

  versionForAttempt(attemptId: string) {
    const card = this.first<CardRow>('SELECT c.* FROM sea_skipping_challenges c JOIN sea_skipping_challenge_plays p ON c.token=p.token WHERE p.attemptId = ?', attemptId);
    if (!card) throw new SeaError(404, 'skipping_challenge_missing');
    return this.original(card).version;
  }

  complete(id: string, attemptId: string, result: SkippingResult, now: number) {
    const token = this.tokenForAttempt(attemptId);
    const card = this.card(token, now);
    const play = this.ownPlay(card.token, id);
    if (play?.attemptId !== attemptId || play.response) throw new SeaError(409, 'skipping_challenge_complete');
    const response = readChallengeThrow(result);
    const original = this.original(card);
    if (!response || response.seed !== original.seed || response.version !== original.version) {
      throw new SeaError(409, 'skipping_request_mismatch');
    }
    this.sql.exec('UPDATE sea_skipping_challenge_plays SET response=?,completedAt=? WHERE attemptId = ?', JSON.stringify(response), now, attemptId);
  }

  forAttempt(id: string, attemptId: string, now: number): SkippingChallenge | null {
    const card = this.first<CardRow>('SELECT c.* FROM sea_skipping_challenges c JOIN sea_skipping_challenge_plays p ON c.token=p.token WHERE p.attemptId = ? AND p.guestId = ? AND c.expiresAt > ?', attemptId, id, now);
    return card ? this.view(card, id, now) : null;
  }
}
