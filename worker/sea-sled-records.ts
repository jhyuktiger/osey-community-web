import { SeaError } from './sea-core.ts';
import { SLED_COURSE_REVISION, SLED_RACE, sampleSledRace, type SledRace } from '../public/sea/sled-race.js';
import { isSledChallengeToken, readSledRecord, type SledRecord, type SledChallenge } from '../public/sea/sled-records.js';

interface SledStorage { exec<T extends Record<string, unknown>>(query: string, ...bindings: (string | number)[]): Iterable<T>; }
type BestRow = {ownerId:string;timeMs:number;recordedAt:number;record:string};
type ChallengeRow = {token:string;ownerId:string;recordedAt:number;record:string;expiresAt:number};
const CHALLENGE_TTL_MS=7*86400000,ROOM_CHALLENGE_LIMIT=512,GUEST_CHALLENGE_LIMIT=8;

/** Bounded records contain only course geometry and server-accepted input paths. */
export class SledRecords {
  private readonly sql:SledStorage;
  constructor(sql:SledStorage){
    this.sql=sql;
    sql.exec('CREATE TABLE IF NOT EXISTS sea_sled_bests (ownerId TEXT PRIMARY KEY,timeMs INTEGER NOT NULL,recordedAt INTEGER NOT NULL,record TEXT NOT NULL) WITHOUT ROWID');
    sql.exec('CREATE TABLE IF NOT EXISTS sea_sled_challenges (token TEXT PRIMARY KEY,ownerId TEXT NOT NULL,recordedAt INTEGER NOT NULL,record TEXT NOT NULL,expiresAt INTEGER NOT NULL,UNIQUE(ownerId,recordedAt)) WITHOUT ROWID');
    sql.exec('CREATE INDEX IF NOT EXISTS sea_sled_challenges_expiry ON sea_sled_challenges(expiresAt)');
  }
  private first<T extends Record<string,unknown>>(query:string,...bindings:(string|number)[]){return Array.from(this.sql.exec<T>(query,...bindings))[0];}
  best(id:string):SledRecord|null{
    const row=this.first<BestRow>('SELECT * FROM sea_sled_bests WHERE ownerId = ?',id);
    if(!row)return null;
    try{return readSledRecord(JSON.parse(row.record));}catch{return null;}
  }
  /** Call only inside settlement's synchronous transaction. Never accepts a posted score. */
  save(race:SledRace){
    const updates=new Map<string,{bestTimeMs:number;isPersonalBest:boolean}>();
    if(race.courseRevision!==SLED_COURSE_REVISION||!Number.isSafeInteger(race.startedAt)||race.startedAt<0||
      !Array.isArray(race.riders)||race.riders.length!==(race.mode==='solo'?1:race.mode==='race'?2:0)||
      race.riders.some((rider,index)=>rider.slot!==index||!/^([a-f0-9]{64})$/.test(rider.playerId))||
      new Set(race.riders.map(rider=>rider.playerId)).size!==race.riders.length)return updates;
    const replay:SledRace={startedAt:0,mode:race.mode,courseRevision:SLED_COURSE_REVISION,riders:race.riders.map(rider=>({playerId:`sled-record-${rider.slot}`,slot:rider.slot,from:rider.from,inputs:rider.inputs,...(rider.start?{start:rider.start}:{})}))};
    let samples;try{samples=sampleSledRace(replay,SLED_RACE.maxMs);}catch{return updates;}
    for(const rider of race.riders){
      const sample=samples.find(item=>item.slot===rider.slot);
      if(!sample||sample.finishMs===null)continue;
      const candidate=readSledRecord({courseRevision:SLED_COURSE_REVISION,recordedAt:race.startedAt,timeMs:Math.round(sample.finishMs-SLED_RACE.goMs),riderSlot:rider.slot,race:replay});
      if(!candidate)continue;
      const previous=this.best(rider.playerId),improved=!previous||candidate.timeMs<previous.timeMs;
      if(improved)this.sql.exec('INSERT INTO sea_sled_bests(ownerId,timeMs,recordedAt,record) VALUES(?,?,?,?) ON CONFLICT(ownerId) DO UPDATE SET timeMs=excluded.timeMs,recordedAt=excluded.recordedAt,record=excluded.record WHERE excluded.timeMs < sea_sled_bests.timeMs',rider.playerId,candidate.timeMs,candidate.recordedAt,JSON.stringify(candidate));
      updates.set(rider.playerId,{bestTimeMs:improved?candidate.timeMs:previous!.timeMs,isPersonalBest:improved});
    }
    return updates;
  }
  private view(row:ChallengeRow,id:string):SledChallenge{
    let record:SledRecord|null=null;try{record=readSledRecord(JSON.parse(row.record));}catch{}
    if(!record)throw new SeaError(410,'sled_challenge_expired');
    return{token:row.token,expiresAt:row.expiresAt,record,isOwner:row.ownerId===id};
  }
  open(id:string,token:unknown,now:number):SledChallenge{
    if(!isSledChallengeToken(token))throw new SeaError(400,'invalid_sled_action');
    const row=this.first<ChallengeRow>('SELECT * FROM sea_sled_challenges WHERE token = ?',token);
    if(!row)throw new SeaError(404,'sled_challenge_missing');
    if(row.expiresAt<=now)throw new SeaError(410,'sled_challenge_expired');
    return this.view(row,id);
  }
  create(id:string,now:number):SledChallenge{
    const best=this.best(id);if(!best)throw new SeaError(404,'sled_record_missing');
    this.sql.exec('DELETE FROM sea_sled_challenges WHERE expiresAt <= ?',now);
    const existing=this.first<ChallengeRow>('SELECT * FROM sea_sled_challenges WHERE ownerId = ? AND recordedAt = ?',id,best.recordedAt);
    if(existing)return this.view(existing,id);
    if(this.first<{n:number}>('SELECT COUNT(*) AS n FROM sea_sled_challenges').n>=ROOM_CHALLENGE_LIMIT||this.first<{n:number}>('SELECT COUNT(*) AS n FROM sea_sled_challenges WHERE ownerId = ?',id).n>=GUEST_CHALLENGE_LIMIT)throw new SeaError(409,'sled_challenge_limit');
    const row={token:crypto.randomUUID().replaceAll('-',''),ownerId:id,recordedAt:best.recordedAt,record:JSON.stringify(best),expiresAt:now+CHALLENGE_TTL_MS};
    this.sql.exec('INSERT INTO sea_sled_challenges(token,ownerId,recordedAt,record,expiresAt) VALUES(?,?,?,?,?)',row.token,id,row.recordedAt,row.record,row.expiresAt);
    return this.view(row,id);
  }
}
