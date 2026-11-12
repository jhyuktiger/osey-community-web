import { isRoomId, letterText, newGuestToken, SeaError } from './sea-core.ts';

const REPLY_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const replyActions = ['reply-list', 'reply-create', 'reply-open', 'reply-send', 'reply-revoke', 'reply-read'] as const;
type ReplyAction = typeof replyActions[number];

interface ReplyStorage {
  sql: { exec<T extends Record<string, unknown> = Record<string, unknown>>(query: string, ...values: (string | number)[]): Iterable<T> };
  transactionSync<T>(work: () => T): T;
}

type ReplyMetadata = {
  threadId: string;
  boatId: string;
  number: number;
  ownerId: string;
  recipientId: string | null;
  expiresAt: number;
  repliedAt: number | null;
  ownerReadAt: number | null;
};
type ReplyRow = ReplyMetadata & { token: string; original: string; replyText: string | null };
type ReplyUpdateReason = 'opened' | 'replied' | 'read' | 'revoked';

export function isBoatReplyAction(action: unknown): action is ReplyAction {
  return replyActions.some(known => known === action);
}

function requireFields(body: Record<string, unknown>, ...fields: string[]) {
  if (Object.keys(body).length !== fields.length + 1 || fields.some(field => !Object.hasOwn(body, field))) {
    throw new SeaError(400, 'invalid_boat_reply_action');
  }
}

function requestId(value: unknown) {
  if (!isRoomId(value)) throw new SeaError(400, 'invalid_boat_reply_action');
  return value.toLowerCase();
}

function unavailable(): never {
  throw new SeaError(404, 'boat_reply_unavailable');
}

function summary(row: ReplyMetadata, id: string) {
  return {
    threadId: row.threadId, boatId: row.boatId, number: row.number,
    role: row.ownerId === id ? 'owner' : 'recipient',
    status: row.repliedAt !== null ? 'answered' : row.recipientId ? 'opened' : 'waiting',
    expiresAt: row.expiresAt,
  } as const;
}

function thread(row: ReplyRow, id: string) {
  return {
    thread: {
      ...summary(row, id), original: row.original,
      reply: row.repliedAt !== null && row.replyText !== null ? { text: row.replyText, createdAt: row.repliedAt } : null,
      ...(row.ownerId === id && row.recipientId === null ? { token: row.token } : {}),
    },
  };
}

export class SeaBoatReplies {
  private storage: ReplyStorage;
  private onUpdate?: (ownerId: string, boatId: string, reason: ReplyUpdateReason) => void;

  constructor(storage: ReplyStorage, onUpdate?: (ownerId: string, boatId: string, reason: ReplyUpdateReason) => void) {
    this.storage = storage;
    this.onUpdate = onUpdate;
    this.storage.sql.exec(`CREATE TABLE IF NOT EXISTS sea_boat_replies (
      boatId TEXT PRIMARY KEY,
      threadId TEXT NOT NULL UNIQUE,
      token TEXT NOT NULL UNIQUE,
      recipientId TEXT,
      createdAt INTEGER NOT NULL,
      expiresAt INTEGER NOT NULL,
      replyText TEXT,
      repliedAt INTEGER
    ) WITHOUT ROWID`);
    this.storage.sql.exec('CREATE INDEX IF NOT EXISTS sea_boat_replies_recipient ON sea_boat_replies(recipientId,expiresAt)');
    const columns = Array.from(this.storage.sql.exec<{name:string}>('PRAGMA table_info(sea_boat_replies)'));
    if (!columns.some(column => column.name === 'ownerReadAt')) this.storage.sql.exec('ALTER TABLE sea_boat_replies ADD COLUMN ownerReadAt INTEGER');
  }

  remove(boatId: string) {
    this.storage.sql.exec('DELETE FROM sea_boat_replies WHERE boatId = ?', boatId);
  }

  hasRecipient(id: string) {
    return Array.from(this.storage.sql.exec('SELECT 1 FROM sea_boat_replies WHERE recipientId = ? LIMIT 1', id)).length > 0;
  }

  handle(id: string, body: Record<string, unknown>, now = Date.now()) {
    switch (body.action) {
      case 'reply-list': {
        requireFields(body);
        const rows = this.storage.sql.exec<ReplyMetadata>(`SELECT r.threadId,r.boatId,b.number,b.ownerId,r.recipientId,r.expiresAt,r.repliedAt,r.ownerReadAt
          FROM sea_boat_replies r JOIN sea_boats b ON b.id=r.boatId
          WHERE (r.recipientId IS NOT NULL OR r.expiresAt > ?) AND (b.ownerId = ? OR r.recipientId = ?)
          ORDER BY COALESCE(r.repliedAt,r.createdAt) DESC,r.threadId`, now, id, id);
        return { threads: Array.from(rows, row => ({ ...summary(row, id), ...(row.ownerId === id && row.repliedAt !== null ? { unread: row.ownerReadAt === null } : {}) })) };
      }
      case 'reply-create':
        requireFields(body, 'boatId');
        return this.create(id, requestId(body.boatId), now);
      case 'reply-open':
        return this.open(id, body, now);
      case 'reply-send': {
        requireFields(body, 'threadId', 'text');
        const text = letterText(body.text);
        if (!text.trim()) throw new SeaError(400, 'invalid_text');
        return this.send(id, requestId(body.threadId), text, now);
      }
      case 'reply-read': {
        requireFields(body, 'threadId');
        const row = this.read('threadId', requestId(body.threadId), now);
        if (!row || row.ownerId !== id) unavailable();
        if (row.repliedAt !== null && row.ownerReadAt === null) {
          this.storage.sql.exec('UPDATE sea_boat_replies SET ownerReadAt = ? WHERE threadId = ? AND ownerReadAt IS NULL', now, row.threadId);
          this.onUpdate?.(id, row.boatId, 'read');
        }
        return { read: true };
      }
      case 'reply-revoke': {
        requireFields(body, 'threadId');
        const threadId = requestId(body.threadId);
        const revoked = this.storage.transactionSync(() => {
          const row = this.read('threadId', threadId, now);
          if (!row || row.ownerId !== id) unavailable();
          this.remove(row.boatId);
          return row;
        });
        this.onUpdate?.(id, revoked.boatId, 'revoked');
        if (revoked.recipientId) this.onUpdate?.(revoked.recipientId, revoked.boatId, 'revoked');
        return { revoked: true };
      }
      default:
        throw new SeaError(400, 'invalid_boat_reply_action');
    }
  }

  private read(field: 'boatId' | 'threadId' | 'token', value: string, now: number) {
    // The bearer link expires independently of a pair already accepted by its recipient.
    const visible = field === 'token' ? 'r.expiresAt > ?' : '(r.recipientId IS NOT NULL OR r.expiresAt > ?)';
    return Array.from(this.storage.sql.exec<ReplyRow>(`SELECT r.*, b.number, b.ownerId, b.text AS original
      FROM sea_boat_replies r JOIN sea_boats b ON b.id=r.boatId WHERE r.${field} = ? AND ${visible}`, value, now))[0];
  }

  private ownsBoat(id: string, boatId: string) {
    return Array.from(this.storage.sql.exec('SELECT 1 FROM sea_boats WHERE id = ? AND ownerId = ?', boatId, id)).length > 0;
  }

  private create(id: string, boatId: string, now: number) {
    return this.storage.transactionSync(() => {
      if (!this.ownsBoat(id, boatId)) unavailable();
      const current = this.read('boatId', boatId, now);
      if (current) return thread(current, id);
      // The primary key limits the private state to one thread per saved boat.
      this.remove(boatId);
      this.storage.sql.exec('INSERT INTO sea_boat_replies(boatId,threadId,token,createdAt,expiresAt) VALUES(?,?,?,?,?)',
        boatId, crypto.randomUUID(), newGuestToken(), now, now + REPLY_TTL_MS);
      return thread(this.read('boatId', boatId, now), id);
    });
  }

  private open(id: string, body: Record<string, unknown>, now: number) {
    if (Object.hasOwn(body, 'token')) {
      requireFields(body, 'token');
      const token = body.token;
      if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) unavailable();
      const { row, claimed } = this.storage.transactionSync(() => {
        const row = this.read('token', token, now);
        if (!row || (row.ownerId !== id && row.recipientId !== null && row.recipientId !== id)) unavailable();
        const claimed = row.ownerId !== id && row.recipientId === null;
        if (claimed) {
          this.storage.sql.exec('UPDATE sea_boat_replies SET recipientId = ? WHERE threadId = ?', id, row.threadId);
          row.recipientId = id;
        }
        return { row, claimed };
      });
      if (claimed) this.onUpdate?.(row.ownerId, row.boatId, 'opened');
      return thread(row, id);
    }
    const field = Object.hasOwn(body, 'boatId') ? 'boatId' : 'threadId';
    requireFields(body, field);
    const value = requestId(body[field]);
    const row = this.read(field, value, now);
    if (!row && field === 'boatId' && this.ownsBoat(id, value)) return { thread: null };
    if (!row || (row.ownerId !== id && (field === 'boatId' || row.recipientId !== id))) unavailable();
    return thread(row, id);
  }

  private send(id: string, threadId: string, text: string, now: number) {
    const { row, committed } = this.storage.transactionSync(() => {
      const row = this.read('threadId', threadId, now);
      if (!row || row.recipientId !== id) unavailable();
      if (row.repliedAt !== null) {
        if (row.replyText !== text) throw new SeaError(409, 'boat_reply_already_sent');
        return { row, committed: false };
      }
      this.storage.sql.exec('UPDATE sea_boat_replies SET replyText = ?, repliedAt = ? WHERE threadId = ?', text, now, threadId);
      return { row: { ...row, replyText: text, repliedAt: now }, committed: true };
    });
    if (committed) this.onUpdate?.(row.ownerId, row.boatId, 'replied');
    return thread(row, id);
  }
}
