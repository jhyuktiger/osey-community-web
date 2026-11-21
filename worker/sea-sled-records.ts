import { SeaError, nickname } from './sea-core.ts';
import { SLED_COURSE_REVISION, SLED_RACE, sampleSledRace, type SledRace } from '../public/sea/sled-race.js';
import { isSledChallengeToken, readSledRecord, type SledRecord, type SledChallenge } from '../public/sea/sled-records.js';

interface SledStorage { exec<T extends Record<string, unknown>>(query: string, ...bindings: (string | number)[]): Iterable<T>; }
type BestRow = {ownerId:string;timeMs:number;recordedAt:number;record:string};
type ChallengeRow = {token:string;ownerId:string;recordedAt:number;record:string;expiresAt:number;kind:'share'|'counter'};
export type SledChallengeRun={token:string;ownerId:string;challengerId:string;startedAt:number};
type InboxRow={id:string;recipientId:string;sourceToken:string;challengerId:string;challengerNickname:string;targetTimeMs:number;timeMs:number;record:string;attemptStartedAt:number;completedAt:number;expiresAt:number;version:number;seenVersion:number};
export type SledInbox={revision:number;unreadCount:number;entries:{id:string;version:number;challengerNickname:string;targetTimeMs:number;timeMs:number;deltaMs:number;completedAt:number;expiresAt:number;unread:boolean}[]};
const CHALLENGE_TTL_MS=7*86400000,ROOM_CHALLENGE_LIMIT=512,GUEST_CHALLENGE_LIMIT=8,COUNTER_LIMIT=512,INBOX_TTL_MS=30*86400000,OWNER_INBOX_LIMIT=32,ROOM_INBOX_LIMIT=512;
const publicId=(id:unknown):id is string=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id);

/** Bounded records contain only course geometry and server-accepted input paths. */
export class SledRecords {
  private readonly sql:SledStorage;
  constructor(sql:SledStorage){
    this.sql=sql;
    sql.exec('CREATE TABLE IF NOT EXISTS sea_sled_bests (ownerId TEXT PRIMARY KEY,timeMs INTEGER NOT NULL,recordedAt INTEGER NOT NULL,record TEXT NOT NULL) WITHOUT ROWID');
    sql.exec('CREATE TABLE IF NOT EXISTS sea_sled_challenges (token TEXT PRIMARY KEY,ownerId TEXT NOT NULL,recordedAt INTEGER NOT NULL,record TEXT NOT NULL,expiresAt INTEGER NOT NULL,UNIQUE(ownerId,recordedAt)) WITHOUT ROWID');
    if(!Array.from(sql.exec<{name:string}>('PRAGMA table_info(sea_sled_challenges)')).some(column=>column.name==='kind'))sql.exec("ALTER TABLE sea_sled_challenges ADD COLUMN kind TEXT NOT NULL DEFAULT 'share'");
    sql.exec('CREATE INDEX IF NOT EXISTS sea_sled_challenges_expiry ON sea_sled_challenges(expiresAt)');
    sql.exec('CREATE TABLE IF NOT EXISTS sea_sled_inbox (id TEXT PRIMARY KEY,recipientId TEXT NOT NULL,sourceToken TEXT NOT NULL,challengerId TEXT NOT NULL,challengerNickname TEXT NOT NULL,targetTimeMs INTEGER NOT NULL,timeMs INTEGER NOT NULL,record TEXT NOT NULL,attemptStartedAt INTEGER NOT NULL,completedAt INTEGER NOT NULL,expiresAt INTEGER NOT NULL,version INTEGER NOT NULL,seenVersion INTEGER NOT NULL DEFAULT 0,UNIQUE(sourceToken,challengerId)) WITHOUT ROWID');
    sql.exec('CREATE INDEX IF NOT EXISTS sea_sled_inbox_recipient ON sea_sled_inbox(recipientId,completedAt)');
    sql.exec('CREATE TABLE IF NOT EXISTS sea_sled_inbox_state (ownerId TEXT PRIMARY KEY,revision INTEGER NOT NULL) WITHOUT ROWID');
  }
  private first<T extends Record<string,unknown>>(query:string,...bindings:(string|number)[]){return Array.from(this.sql.exec<T>(query,...bindings))[0];}
  best(id:string):SledRecord|null{
    const row=this.first<BestRow>('SELECT * FROM sea_sled_bests WHERE ownerId = ?',id);
    if(!row)return null;
    try{return readSledRecord(JSON.parse(row.record));}catch{return null;}
  }
  private raceRecords(race:SledRace){
    const records=new Map<string,SledRecord>();
    if(race.courseRevision!==SLED_COURSE_REVISION||!Number.isSafeInteger(race.startedAt)||race.startedAt<0||
      !Array.isArray(race.riders)||race.riders.length!==(race.mode==='solo'?1:race.mode==='race'?2:0)||
      race.riders.some((rider,index)=>rider.slot!==index||!/^([a-f0-9]{64})$/.test(rider.playerId))||
      new Set(race.riders.map(rider=>rider.playerId)).size!==race.riders.length)return records;
    const replay:SledRace={startedAt:0,mode:race.mode,courseRevision:SLED_COURSE_REVISION,riders:race.riders.map(rider=>({playerId:`sled-record-${rider.slot}`,slot:rider.slot,from:rider.from,inputs:rider.inputs,...(rider.start?{start:rider.start}:{})}))};
    let samples;try{samples=sampleSledRace(replay,SLED_RACE.maxMs);}catch{return records;}
    for(const rider of race.riders){
      const sample=samples.find(item=>item.slot===rider.slot);
      if(!sample||sample.finishMs===null)continue;
      const candidate=readSledRecord({courseRevision:SLED_COURSE_REVISION,recordedAt:race.startedAt,timeMs:Math.round(sample.finishMs-SLED_RACE.goMs),riderSlot:rider.slot,race:replay});
      if(candidate)records.set(rider.playerId,candidate);
    }
    return records;
  }
  /** Call only inside settlement's synchronous transaction. Never accepts a posted score. */
  save(race:SledRace){
    const updates=new Map<string,{bestTimeMs:number;isPersonalBest:boolean}>();
    for(const [id,candidate] of this.raceRecords(race)){
      const previous=this.best(id),improved=!previous||candidate.timeMs<previous.timeMs;
      if(improved)this.sql.exec('INSERT INTO sea_sled_bests(ownerId,timeMs,recordedAt,record) VALUES(?,?,?,?) ON CONFLICT(ownerId) DO UPDATE SET timeMs=excluded.timeMs,recordedAt=excluded.recordedAt,record=excluded.record WHERE excluded.timeMs < sea_sled_bests.timeMs',id,candidate.timeMs,candidate.recordedAt,JSON.stringify(candidate));
      updates.set(id,{bestTimeMs:improved?candidate.timeMs:previous!.timeMs,isPersonalBest:improved});
    }
    return updates;
  }
  private view(row:ChallengeRow,id:string):SledChallenge{
    let record:SledRecord|null=null;try{record=readSledRecord(JSON.parse(row.record));}catch{}
    if(!record)throw new SeaError(410,'sled_challenge_expired');
    return{token:row.token,expiresAt:row.expiresAt,record,isOwner:row.ownerId===id};
  }
  open(id:string,token:unknown,now:number):SledChallenge{
    return this.admit(id,token,now).challenge;
  }
  admit(id:string,token:unknown,now:number){
    if(!isSledChallengeToken(token))throw new SeaError(400,'invalid_sled_action');
    const row=this.first<ChallengeRow>('SELECT * FROM sea_sled_challenges WHERE token = ?',token);
    if(!row)throw new SeaError(404,'sled_challenge_missing');
    if(row.expiresAt<=now)throw new SeaError(410,'sled_challenge_expired');
    return{challenge:this.view(row,id),ownerId:row.ownerId};
  }
  create(id:string,now:number):SledChallenge{
    const best=this.best(id);if(!best)throw new SeaError(404,'sled_record_missing');
    return this.createCard(id,best,now,'share');
  }
  private createCard(id:string,record:SledRecord,now:number,kind:'share'|'counter'):SledChallenge{
    this.sql.exec('DELETE FROM sea_sled_challenges WHERE expiresAt <= ?',now);
    const existing=this.first<ChallengeRow>('SELECT * FROM sea_sled_challenges WHERE ownerId = ? AND recordedAt = ?',id,record.recordedAt);
    if(existing)return this.view(existing,id);
    const total=this.first<{n:number}>('SELECT COUNT(*) AS n FROM sea_sled_challenges WHERE kind = ?',kind).n;
    if(kind==='counter'?total>=COUNTER_LIMIT:total>=ROOM_CHALLENGE_LIMIT||this.first<{n:number}>("SELECT COUNT(*) AS n FROM sea_sled_challenges WHERE ownerId = ? AND kind = 'share'",id).n>=GUEST_CHALLENGE_LIMIT)throw new SeaError(409,kind==='counter'?'sled_counter_limit':'sled_challenge_limit');
    const row={token:crypto.randomUUID().replaceAll('-',''),ownerId:id,recordedAt:record.recordedAt,record:JSON.stringify(record),expiresAt:now+CHALLENGE_TTL_MS,kind};
    this.sql.exec('INSERT INTO sea_sled_challenges(token,ownerId,recordedAt,record,expiresAt,kind) VALUES(?,?,?,?,?,?)',row.token,id,row.recordedAt,row.record,row.expiresAt,kind);
    return this.view(row,id);
  }
  restoreRun(value:unknown,race:(SledRace&{ghost?:{token:string}})|undefined):SledChallengeRun|undefined{
    if(!value||typeof value!=='object'||Array.isArray(value))return;
    const run=value as SledChallengeRun;
    if(!race||race.courseRevision!==SLED_COURSE_REVISION||race.mode!=='solo'||race.riders.length!==1||!isSledChallengeToken(run.token)||!publicId(run.ownerId)||!publicId(run.challengerId)||run.startedAt!==race.startedAt||run.challengerId!==race.riders[0].playerId||run.token!==race.ghost?.token)return;
    return{token:run.token,ownerId:run.ownerId,challengerId:run.challengerId,startedAt:run.startedAt};
  }
  hasInboxIdentity(id:string){return Boolean(this.first('SELECT id FROM sea_sled_inbox WHERE recipientId = ? OR challengerId = ? LIMIT 1',id,id));}
  nextInboxExpiry(){return this.first<{expiresAt:number|null}>('SELECT MIN(expiresAt) AS expiresAt FROM sea_sled_inbox')?.expiresAt??Infinity;}
  private touch(id:string,affected:Set<string>){
    this.sql.exec('INSERT INTO sea_sled_inbox_state(ownerId,revision) VALUES(?,1) ON CONFLICT(ownerId) DO UPDATE SET revision=revision+1',id);affected.add(id);
  }
  pruneInbox(now:number,affected:Set<string>){
    const owners=new Set(Array.from(this.sql.exec<{recipientId:string}>('SELECT DISTINCT recipientId FROM sea_sled_inbox WHERE expiresAt <= ?',now)).map(row=>row.recipientId));
    this.sql.exec('DELETE FROM sea_sled_inbox WHERE expiresAt <= ?',now);
    for(const id of owners)this.touch(id,affected);
  }
  inbox(id:string):SledInbox{
    const revision=this.first<{revision:number}>('SELECT revision FROM sea_sled_inbox_state WHERE ownerId = ?',id)?.revision??0;
    const entries=Array.from(this.sql.exec<InboxRow>('SELECT id,version,challengerNickname,targetTimeMs,timeMs,completedAt,expiresAt,seenVersion FROM sea_sled_inbox WHERE recipientId = ? ORDER BY completedAt DESC,id LIMIT ?',id,OWNER_INBOX_LIMIT)).map(row=>({id:row.id,version:row.version,challengerNickname:row.challengerNickname,targetTimeMs:row.targetTimeMs,timeMs:row.timeMs,deltaMs:row.timeMs-row.targetTimeMs,completedAt:row.completedAt,expiresAt:row.expiresAt,unread:row.seenVersion<row.version}));
    return{revision,unreadCount:entries.filter(entry=>entry.unread).length,entries};
  }
  complete(run:SledChallengeRun|undefined,race:SledRace&{ghost?:{token:string;record:SledRecord}},challengerNickname:string,now:number,affected:Set<string>){
    this.pruneInbox(now,affected);
    const binding=this.restoreRun(run,race);
    if(!binding||binding.ownerId===binding.challengerId)return;
    const record=this.raceRecords(race).get(binding.challengerId),target=readSledRecord(race.ghost?.record);
    if(!record||!target)return;
    const previous=this.first<InboxRow>('SELECT * FROM sea_sled_inbox WHERE sourceToken = ? AND challengerId = ?',binding.token,binding.challengerId);
    if(previous&&(previous.recipientId!==binding.ownerId||record.recordedAt<=previous.attemptStartedAt))return;
    const id=previous?.id??crypto.randomUUID().replaceAll('-',''),version=(previous?.version??0)+1;
    this.sql.exec('INSERT INTO sea_sled_inbox(id,recipientId,sourceToken,challengerId,challengerNickname,targetTimeMs,timeMs,record,attemptStartedAt,completedAt,expiresAt,version,seenVersion) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,0) ON CONFLICT(sourceToken,challengerId) DO UPDATE SET challengerNickname=excluded.challengerNickname,targetTimeMs=excluded.targetTimeMs,timeMs=excluded.timeMs,record=excluded.record,attemptStartedAt=excluded.attemptStartedAt,completedAt=excluded.completedAt,expiresAt=excluded.expiresAt,version=excluded.version',id,binding.ownerId,binding.token,binding.challengerId,nickname(challengerNickname,''),target.timeMs,record.timeMs,JSON.stringify(record),record.recordedAt,now,now+INBOX_TTL_MS,version);
    this.touch(binding.ownerId,affected);
    const overflow=Array.from(this.sql.exec<{id:string;recipientId:string}>('SELECT id,recipientId FROM sea_sled_inbox WHERE recipientId = ? ORDER BY completedAt DESC,id LIMIT -1 OFFSET ?',binding.ownerId,OWNER_INBOX_LIMIT));
    for(const row of overflow){this.sql.exec('DELETE FROM sea_sled_inbox WHERE id = ?',row.id);this.touch(row.recipientId,affected);}
    const roomOverflow=Array.from(this.sql.exec<{id:string;recipientId:string}>('SELECT id,recipientId FROM sea_sled_inbox ORDER BY completedAt DESC,id LIMIT -1 OFFSET ?',ROOM_INBOX_LIMIT));
    for(const row of roomOverflow){this.sql.exec('DELETE FROM sea_sled_inbox WHERE id = ?',row.id);this.touch(row.recipientId,affected);}
  }
  acknowledge(id:string,receipts:unknown,affected:Set<string>){
    if(!Array.isArray(receipts)||receipts.length>OWNER_INBOX_LIMIT)throw new SeaError(400,'invalid_sled_action');
    const seen=new Set<string>();
    for(const entry of receipts){if(!entry||typeof entry!=='object'||Array.isArray(entry)||Object.keys(entry).length!==2||!isSledChallengeToken(entry.id)||!Number.isSafeInteger(entry.version)||entry.version<1||seen.has(entry.id))throw new SeaError(400,'invalid_sled_action');seen.add(entry.id);}
    let changed=false;
    for(const entry of receipts){const row=this.first<InboxRow>('SELECT version,seenVersion FROM sea_sled_inbox WHERE id = ? AND recipientId = ?',entry.id,id);if(row&&row.version===entry.version&&row.seenVersion<row.version){this.sql.exec('UPDATE sea_sled_inbox SET seenVersion = version WHERE id = ? AND recipientId = ? AND version = ?',entry.id,id,entry.version);changed=true;}}
    if(changed)this.touch(id,affected);
    return this.inbox(id);
  }
  counter(id:string,receiptId:unknown,version:unknown,now:number):SledChallenge{
    if(!isSledChallengeToken(receiptId)||typeof version!=='number'||!Number.isSafeInteger(version)||version<1)throw new SeaError(400,'invalid_sled_action');
    const row=this.first<InboxRow>('SELECT * FROM sea_sled_inbox WHERE id = ? AND recipientId = ?',receiptId,id);
    if(!row||row.expiresAt<=now)throw new SeaError(404,'sled_result_missing');
    if(row.version!==version)throw new SeaError(409,'sled_result_changed');
    let record:SledRecord|null=null;try{record=readSledRecord(JSON.parse(row.record));}catch{}
    if(!record||row.challengerId===id||record.recordedAt!==row.attemptStartedAt||record.timeMs!==row.timeMs)throw new SeaError(404,'sled_result_missing');
    const challenge=this.createCard(row.challengerId,record,now,'counter');
    return{...challenge,isOwner:false};
  }
}
