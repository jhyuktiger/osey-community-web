import { SEA_HEADERS, SEA_LIMITS, SEA_RECOVERY_LIMITS, SeaError, guestToken, isRoomId, letterText, newGuestToken, nickname, publicBoat, publicGuestId, readSeaCookie, readSeaJson, recoveryCodeHash, seaBadge, seaColor, seaFailure, seaGender, seaJson, seaPose, playerPosePosition, resolvePlayerPoseCollision, type OwnBoat, type SeaPlayer, type SeaProfile } from './sea-core.ts';
import { JUMP_DURATION, emoteById } from '../public/sea/harbor-actions.js';
import { BEACH_BOUNDS,isStandable,PLAYER_CLEARANCE,findHarborArrival,type HarborPoint } from '../public/sea/harbor-layout.js';
import { phraseById } from '../public/sea/social-actions.js';
import { BEACH_LIFE_ANCHORS, beachLifePosition, beachBallRollPosition, type BeachLifeEvent, type BeachLifeId } from '../public/sea/beach-life.js';
import { CREATURE_IDS, creatureClock, creaturePosition, creatureRollBlocked, creatureMoveBlocked, planCreatureMotion, readCreatureMotion, type CreatureMotions } from '../public/sea/creature-motion.js';
import { MINING_DURATION_MS, MINING_BOAT_EFFECT, isNearMiningSite, miningProgress, type MiningActive, type MiningState } from '../public/sea/mining-rules.js';
import { SKIPPING_SPOTS,SKIPPING_ATTEMPT_MS,SKIPPING_PRACTICE_ATTEMPT_MS,SKIPPING_DAILY_LIMIT,SKIPPING_DURATION,skippingInput,skippingDayKey,skippingWeekKey,skippingSeed,resolveSkippingThrow,type SkippingMode,type SkippingAttempt,type SkippingResult } from '../public/sea/skipping-rules.js';
import { BLOCK_VERIFICATION_NODES,blockVerificationNode,nearbyBlockVerificationNode,readBlockVerification,type BlockVerification } from '../public/sea/block-verification.js';
import { MEET_INVITE_TTL_MS,findMeetArrival,isMeetInviteToken } from '../public/sea/meet-invite.js';
import { SeaBoatReplies,isBoatReplyAction } from './sea-boat-replies.ts';
import { SeaEvening } from './sea-evening.ts';
import { SkippingChallenges } from './sea-skipping-challenge.ts';
import { SeaWardrobe } from './sea-wardrobe.ts';
import { SLED_COURSE, isNearSledStart } from '../public/sea/sled-course.js';
import { SLED_COURSE_REVISION, SLED_RACE, sampleSledRace, type SledDirection, type SledRace } from '../public/sea/sled-race.js';
import { SledRecords, type SledChallengeRun } from './sea-sled-records.ts';
import { isSledChallengeToken, type SledGhost } from '../public/sea/sled-records.js';

interface SqlStorage { exec<T extends Record<string, unknown> = Record<string, unknown>>(query: string, ...bindings: (string | number)[]): Iterable<T>; }
interface SeaSocket {
  send(message: string): void;
  close(code?: number, reason?: string): void;
  serializeAttachment(value: unknown): void;
  deserializeAttachment(): unknown;
}
interface SeaState {
  storage: { sql: SqlStorage; transactionSync<T>(callback: () => T): T; setAlarm?(scheduledTime:number):Promise<void> };
  acceptWebSocket(socket: SeaSocket): void;
  getWebSockets(): SeaSocket[];
}
export interface SeaEnv {
  SEA_OPERATIONS?: { idFromName(name: string): unknown; get(id: unknown): { fetch(request: Request): Promise<Response> } };
  SEA_ROOMS: { idFromName(name: string): unknown; get(id: unknown): { fetch(request: Request): Promise<Response> } };
}
type ProfileRow = SeaProfile & { nextNumber: number; createdAt: number };
type MiningRow = {id:string;available:number;activeActionId:string;startedAt:number;endsAt:number;lastActionId:string;lastResult:string};
type RecoveryRow = { ownerId:string;codeHash:string;expiresAt:number };
type CoinWallet={id:string;balance:number;dayKey:string;dailyUsed:number;best10:number;lastResult:string;lastAt:number};
type SkippingRow={id:string;ownerId:string;requestId:string;mode:SkippingMode;status:string;createdAt:number;expiresAt:number;spotId:string;seed:number;result:string;committedAt:number};
const SKIPPING_LEDGER_LIMIT=131072,SKIPPING_ROOM_ATTEMPTS=8192,SKIPPING_GUEST_RECEIPTS=256,SKIPPING_COIN_CAP=999;
type ModerationPolicyRow={targetId:string;expiresAt:number;reason:string};
type ModerationReceipt={actionId:string;kind:'restrict'|'release'|'lock'|'unlock';targetId?:string;expiresAt:number|null;appliedAt:number};
type PreparedReport={id:string;reporterId:string;targetId:string;targetNickname:string;reason:string;createdAt:number};
type BlockRoundRow={roundId:string;endsAt:number;results:string};
type MeetInviteRow=HarborPoint & {token:string;ownerId:string;createdAt:number;expiresAt:number;arrivals:string};
type SledLobby={waitingId:string|null;expiresAt:number|null;courseRevision?:typeof SLED_COURSE_REVISION;invitedId?:string;resultAt?:number};
type RecordedSledRace=SledRace & {ghost?:SledGhost};
type SledResult={type:'sled-result';startedAt:number;mode:SledRace['mode'];results:{playerId:string;timeMs:number|null;player:SeaPlayer;bestTimeMs?:number;isPersonalBest?:boolean}[];serverNow:number;ghost?:{token:string;timeMs:number;deltaMs:number|null}};
type SledCheckpoint={race?:RecordedSledRace;lobby:SledLobby;result?:SledResult;challengeRun?:SledChallengeRun};
const SLED_WAIT_MS=90_000,SLED_RESULT_MS=15_000,SLED_REMATCH_MS=90_000,SLED_INPUT_STEP_MS=75;
const emptySledLobby:SledLobby={waitingId:null,expiresAt:null};
const sledLandingMinX=SLED_RACE.minX-.78,sledLandingMaxX=SLED_RACE.maxX+.78;
const sledLandingPoints=Array.from({length:Math.ceil((sledLandingMaxX-sledLandingMinX)/.85)+1},(_,index)=>Math.min(sledLandingMaxX,sledLandingMinX+.85*index))
  .flatMap(x=>[SLED_RACE.finishZ-.45,SLED_RACE.finishZ-2.05].map(z=>({x,z})))
  .filter(({x,z})=>isStandable(x,z));
const BLOCK_ROUND_MS=120000,BLOCK_RESULT_MS=20000;
const MEET_ROOM_LINKS=128,MEET_GUEST_LINKS=4,MEET_CREATE_INTERVAL_MS=1500;
const emptyVerification:BlockVerification={type:'block-verification',roundId:null,endsAt:0,results:[]};

const parkChainTip='garden-block-3';
const parkCandidate={
  previousBlock:'garden-block-3',
  transactions:[{input:'output-8',outputs:[4,2]},{input:'output-12',outputs:[3,2]}],
} as const;
// Each station checks the same teaching candidate against the same local
// chain tip and unspent outputs. Each input may be spent once.
function verifiesParkCandidate() {
  const unspent=new Map<string,number>([['output-8',7],['output-12',5]]);
  return parkCandidate.previousBlock===parkChainTip&&parkCandidate.transactions.every(({input,outputs})=>{
    const amount=unspent.get(input);
    unspent.delete(input);
    return amount!==undefined&&outputs.every(value=>Number.isSafeInteger(value)&&value>0)&&outputs.reduce<number>((total,value)=>total+value,0)<=amount;
  });
}
const MODERATION_RECEIPT_LIMIT=2048,PREPARED_REPORT_LIMIT=2000,REPORT_COOLDOWN_MS=30000,REPORT_DAY_MS=86400000;
const moderationReasons=new Set(['safety','spam','inappropriate-name','blocking','review-complete']);
const reportReasons=new Set(['spam','inappropriate-name','harassment','blocking','other']);
const publicId=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const MINING_LIVE_MS=4000;
type SocketAttachment = { player: SeaPlayer; lastPoseAt: number; windowAt: number; messages: number; lastSavedAt?: number; lastChatAt?: number; lastTravelAt?: number; lastBeachActionAt?: number; effects?: BeachLifeEvent[]; creatures?:CreatureMotions; castleReceipts?:{id:string;at:number}[]; sledCourseRevision?:typeof SLED_COURSE_REVISION };
// Keep the first arrival at the engine start; later arrivals use the closest
// free beach position. Socket snapshots are authoritative for each client.
const initialPose = { x: 1.8, z: 3.2, rotation: 0, moving: false };
const beachSpawnPoints = (() => {
  const points: { x: number; z: number; column: number; row: number }[] = [];
  const step = 0.5;
  for (let column = Math.ceil((BEACH_BOUNDS.minX - initialPose.x) / step); column <= Math.floor((BEACH_BOUNDS.maxX - initialPose.x) / step); column++) {
    for (let row = Math.ceil((BEACH_BOUNDS.minZ - initialPose.z) / step); row <= Math.floor((BEACH_BOUNDS.maxZ - initialPose.z) / step); row++) {
      points.push({ x: Number((initialPose.x + column * step).toFixed(2)), z: Number((initialPose.z + row * step).toFixed(2)), column, row });
    }
  }
  // Same-distance arrivals spread to the sides before moving toward the water.
  return points.sort((a, b) => (a.column ** 2 + a.row ** 2) - (b.column ** 2 + b.row ** 2) || Math.abs(a.row) - Math.abs(b.row) || b.column - a.column || b.row - a.row);
})();
function freshSpawn(players: SeaPlayer[],blocked:(point:{x:number;z:number})=>boolean=()=>false) {
  const bodies=players.map(playerPosePosition);
  const point = beachSpawnPoints.find(candidate => isStandable(candidate.x,candidate.z)&&!blocked(candidate)&&bodies.every(body => (candidate.x - body.x) ** 2 + (candidate.z - body.z) ** 2 >= 2.25 - 1e-8));
  return point ? { ...initialPose, x: point.x, z: point.z } : undefined;
}
function attachment(socket: SeaSocket): SocketAttachment | undefined {
  try {
    const data = socket.deserializeAttachment() as SocketAttachment | null;
    return data?.player?.id && /^[a-f0-9]{64}$/.test(data.player.id) ? {...data,player:{...data.player,badge:seaBadge(undefined,data.player.id,data.player.badge)}} : undefined;
  } catch { return; }
}
function profile(row: SeaProfile): SeaProfile { return { id: row.id, nickname: row.nickname, gender: row.gender, color: row.color, badge: seaBadge(undefined,row.id,row.badge) }; }
function sendSocketEvent(socket:SeaSocket,event:unknown) {
  try { socket.send(JSON.stringify(event)); } catch { /* The socket may be closing. */ }
}

/** Hibernation checkpoints are public prop state, never profile or event history. */
function publicBeachCheckpoint(value:unknown,now:number):BeachLifeEvent|undefined {
  if (!value || typeof value!=='object' || Array.isArray(value)) return;
  const event=value as Record<string,unknown>;
  if (Object.keys(event).some(key=>!['type','id','action','actionId','at','x','z','rotation','playerId','endX','endZ','stage'].includes(key))) return;
  if(event.playerId!==undefined&&(event.id!=='dog'||!publicId(event.playerId)))return;
  const definition=BEACH_LIFE_ANCHORS.find(item=>item.id===event.id);
  if (!definition || event.type!=='beach-life' || event.action!==definition.action || !isRoomId(event.actionId)) return;
  const {at,x,z,rotation}=event;
  if (typeof at!=='number'||typeof x!=='number'||typeof z!=='number'||typeof rotation!=='number'||![at,x,z,rotation].every(Number.isFinite)) return;
  if (at<0 || at>now || (definition.id==='sandcastle'?now-at>=45:definition.id!=='volleyball'&&now-at>=6) || rotation<0 || rotation>=Math.PI*2 || z<1.2 || !isStandable(x,z)) return;
  const dx=Math.abs(x-definition.x),dz=Math.abs(z-definition.z),epsilon=1e-8;
  if (definition.id==='volleyball') {if (Math.hypot(dx,dz)>3.3+epsilon) return;}
  else if (definition.id==='dog') {if (x<-.01 || x>4.01 || z<6.99 || z>15.01) return;}
  else if (definition.id==='crab') {if (x< -4.01 || x> -1.99 || z<1.84 || z>11.01) return;}
  else if (dx>epsilon || dz>epsilon) return;
  if(event.stage!==undefined&&(definition.id!=='sandcastle'||!Number.isInteger(event.stage)||Number(event.stage)<1||Number(event.stage)>3))return;
  let endpoint={};
  if(event.endX!==undefined||event.endZ!==undefined){
    if(definition.id!=='volleyball'||typeof event.endX!=='number'||typeof event.endZ!=='number'||![event.endX,event.endZ].every(Number.isFinite))return;
    const end=beachLifePosition('volleyball',now+3,{id:'volleyball',at,x,z,rotation,endX:event.endX,endZ:event.endZ},{isStandable});
    if(Math.abs(end.x-event.endX)>1e-8||Math.abs(end.z-event.endZ)>1e-8)return;
    endpoint={endX:event.endX,endZ:event.endZ};
  }
  return {...endpoint,...(event.stage!==undefined?{stage:Number(event.stage)}:{}),type:'beach-life',id:definition.id,action:definition.action,actionId:event.actionId.toLowerCase(),at,x,z,rotation,...(typeof event.playerId==='string'?{playerId:event.playerId}:{})};
}

// Each invitation UUID maps to one SQLite-backed room. Critical writes stay synchronous.
export class SeaRoom {
  private ctx: SeaState;
  private readonly boatReplies: SeaBoatReplies;
  private readonly evening: SeaEvening;
  private readonly skippingChallenges: SkippingChallenges;
  private readonly wardrobe: SeaWardrobe;
  private lastQuickChatAt = new Map<string,number>();
  private lastBeachActionAt = new Map<string,number>();
  private beachActions = new Map<BeachLifeId,BeachLifeEvent>();
  private seenBeachActions = new Map<string,number>();
  private castleReceipts = new Map<string,number>();
  private creatureMotions:CreatureMotions = {};
  private readonly sledRecords:SledRecords;
  private sledRace?:RecordedSledRace;
  private sledChallengeRun?:SledChallengeRun;
  private sledLobby:SledLobby=emptySledLobby;
  private sledResult?:SledResult;
  private sledEnd=Infinity;
  constructor(ctx: SeaState) {
    this.ctx = ctx;
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_profiles (id TEXT PRIMARY KEY, nickname TEXT NOT NULL, gender TEXT NOT NULL, color TEXT NOT NULL, nextNumber INTEGER NOT NULL DEFAULT 1, createdAt INTEGER NOT NULL) WITHOUT ROWID');
    if (!this.rows<{name:string}>('PRAGMA table_info(sea_profiles)').some(column=>column.name==='badge')) ctx.storage.sql.exec("ALTER TABLE sea_profiles ADD COLUMN badge TEXT NOT NULL DEFAULT ''");
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_boats (id TEXT PRIMARY KEY, ownerId TEXT NOT NULL, number INTEGER NOT NULL, color TEXT NOT NULL, createdAt INTEGER NOT NULL, text TEXT NOT NULL) WITHOUT ROWID');
    if (!this.rows<{name:string}>('PRAGMA table_info(sea_boats)').some(column=>column.name==='effect')) ctx.storage.sql.exec('ALTER TABLE sea_boats ADD COLUMN effect TEXT');
    ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS sea_boats_owner ON sea_boats(ownerId)');
    // Keep the ID after deletion so delayed retries cannot create the boat again.
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_boat_launch_receipts (ownerId TEXT NOT NULL, launchId TEXT NOT NULL, boatId TEXT NOT NULL, PRIMARY KEY(ownerId, launchId)) WITHOUT ROWID');
    this.boatReplies=new SeaBoatReplies(ctx.storage,(id,boatId,reason)=>this.notifyGuest(id,{type:'boat-reply-updated',boatId,reason}));
    this.evening=new SeaEvening(ctx.storage,{
      canonicalId:id=>this.canonicalId(id),
      livePlayer:(id,now)=>this.liveGuest(id,now)?.player,
      assertWritable:id=>this.assertWritable(id),
      notify:(id,event)=>this.notifyGuest(id,event),
    });
    this.skippingChallenges=new SkippingChallenges(ctx.storage.sql);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_resting_poses (id TEXT PRIMARY KEY, pose TEXT NOT NULL, updatedAt INTEGER NOT NULL) WITHOUT ROWID');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_block_round (slot INTEGER PRIMARY KEY CHECK (slot = 1), roundId TEXT NOT NULL, endsAt INTEGER NOT NULL, results TEXT NOT NULL) WITHOUT ROWID');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_sled_activity (slot INTEGER PRIMARY KEY CHECK (slot = 1), value TEXT NOT NULL) WITHOUT ROWID');
    this.sledRecords=new SledRecords(ctx.storage.sql);
    const sledCheckpoint=this.rows<{value:string}>('SELECT value FROM sea_sled_activity WHERE slot = 1')[0];
    if(sledCheckpoint){
      const state=JSON.parse(sledCheckpoint.value) as SledCheckpoint;
      this.sledRace=state.race;this.sledResult=state.result;
      this.sledChallengeRun=this.sledRecords.restoreRun(state.challengeRun,this.sledRace);
      if(state.lobby?.courseRevision===SLED_COURSE_REVISION)this.sledLobby=state.lobby;
      if(this.sledRace)this.sledEnd=this.sledFinishDeadline(this.sledRace);
    }
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS sea_meet_invites (token TEXT PRIMARY KEY, requestId TEXT NOT NULL, ownerId TEXT NOT NULL, createdAt INTEGER NOT NULL, expiresAt INTEGER NOT NULL, x REAL NOT NULL, z REAL NOT NULL, arrivals TEXT NOT NULL DEFAULT '[]', UNIQUE(ownerId,requestId)) WITHOUT ROWID");
    // At most one fixed-size record per bounded room profile; no action history,
    // letters or public reward balances are copied into hibernation attachments.
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS sea_mining_state (id TEXT PRIMARY KEY, available INTEGER NOT NULL DEFAULT 0, activeActionId TEXT NOT NULL DEFAULT '', startedAt INTEGER NOT NULL DEFAULT 0, endsAt INTEGER NOT NULL DEFAULT 0, lastActionId TEXT NOT NULL DEFAULT '', lastResult TEXT NOT NULL DEFAULT '') WITHOUT ROWID");
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS sea_coin_wallet (id TEXT PRIMARY KEY, balance INTEGER NOT NULL DEFAULT 0, dayKey TEXT NOT NULL DEFAULT '', dailyUsed INTEGER NOT NULL DEFAULT 0, best10 INTEGER NOT NULL DEFAULT 0, lastResult TEXT NOT NULL DEFAULT '', lastAt INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID");
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_coin_ledger (id TEXT PRIMARY KEY,ownerId TEXT NOT NULL,delta INTEGER NOT NULL,reason TEXT NOT NULL,createdAt INTEGER NOT NULL) WITHOUT ROWID');
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS sea_skipping_attempts (id TEXT PRIMARY KEY,ownerId TEXT NOT NULL,requestId TEXT NOT NULL,mode TEXT NOT NULL,status TEXT NOT NULL,createdAt INTEGER NOT NULL,expiresAt INTEGER NOT NULL,spotId TEXT NOT NULL,seed INTEGER NOT NULL,result TEXT NOT NULL DEFAULT '',committedAt INTEGER NOT NULL DEFAULT 0,UNIQUE(ownerId,requestId)) WITHOUT ROWID");
    ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS sea_skipping_owner ON sea_skipping_attempts(ownerId,status,createdAt)');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_skipping_scores (weekKey TEXT NOT NULL,id TEXT NOT NULL,distance10 INTEGER NOT NULL,attemptId TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(weekKey,id)) WITHOUT ROWID');
    // Recovery is scoped by this room's Durable Object. Keep the original
    // credential and ownership rows intact; an empty new principal only links
    // to a canonical owner. There is never a second copy of private letters.
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_identity_aliases (id TEXT PRIMARY KEY, ownerId TEXT NOT NULL) WITHOUT ROWID');
    ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS sea_identity_aliases_owner ON sea_identity_aliases(ownerId)');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_recovery_codes (ownerId TEXT PRIMARY KEY, codeHash TEXT NOT NULL UNIQUE, expiresAt INTEGER NOT NULL) WITHOUT ROWID');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_recovery_limits (id TEXT PRIMARY KEY, windowAt INTEGER NOT NULL, attempts INTEGER NOT NULL) WITHOUT ROWID');
    // One hashed confirmation per linked device allows a lost-response retry.
    // A receipt never authorizes a second device to redeem the consumed code.
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_recovery_receipts (principalId TEXT PRIMARY KEY, codeHash TEXT NOT NULL, expiresAt INTEGER NOT NULL) WITHOUT ROWID');
    // Policies are one row per existing canonical guest plus the room lock.
    // Receipts and reports are immutable and admission-capped, never histories
    // of private letters or recovery credentials.
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_moderation_policies (targetId TEXT PRIMARY KEY, expiresAt INTEGER NOT NULL, reason TEXT NOT NULL) WITHOUT ROWID');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_moderation_receipts (actionId TEXT PRIMARY KEY, payload TEXT NOT NULL, receipt TEXT NOT NULL) WITHOUT ROWID');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS sea_prepared_reports (id TEXT PRIMARY KEY, payload TEXT NOT NULL, reporterId TEXT NOT NULL, targetId TEXT NOT NULL, targetNickname TEXT NOT NULL, reason TEXT NOT NULL, createdAt INTEGER NOT NULL) WITHOUT ROWID');
    ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS sea_prepared_reports_reporter ON sea_prepared_reports(reporterId,createdAt)');
    this.wardrobe=new SeaWardrobe(ctx.storage,{
      evidence:id=>{
        const sled=this.rows<{timeMs:number}>('SELECT timeMs FROM sea_sled_bests WHERE ownerId = ?',id)[0];
        const best=this.rows<{best10:number}>('SELECT best10 FROM sea_coin_wallet WHERE id = ?',id)[0];
        return {boatLaunched:Number.isSafeInteger(this.getProfile(id)?.nextNumber)&&(this.getProfile(id)?.nextNumber??0)>1,skipping20m:Number.isSafeInteger(best?.best10)&&(best?.best10??0)>=200,sledFinished:Number.isFinite(sled?.timeMs)&&(sled?.timeMs??0)>0};
      },
      assertWritable:id=>this.assertWritable(id),notify:(id,event)=>this.notifyGuest(id,event),broadcast:event=>this.broadcast(event),
    });
    this.restoreBeachActions(Date.now()/1000);
    void this.scheduleRoomAlarm();
  }
  private rows<T extends Record<string, unknown>>(query: string, ...values: (string | number)[]): T[] { return Array.from(this.ctx.storage.sql.exec<T>(query, ...values)); }
  private getProfile(id: string) { return this.rows<ProfileRow>('SELECT * FROM sea_profiles WHERE id = ?', id)[0]; }
  private hasAlias(id:string) { return this.rows<{ownerId:string}>('SELECT ownerId FROM sea_identity_aliases WHERE id = ?',id)[0]; }
  private canonicalId(id:string):string {
    const alias=this.hasAlias(id);
    if(!alias)return id;
    // Only direct links to an existing canonical profile are valid. Fail closed
    // for corrupt/cyclic/dangling links instead of chasing an unbounded chain.
    if(!/^[a-f0-9]{64}$/.test(alias.ownerId)||alias.ownerId===id||this.hasAlias(alias.ownerId)||!this.getProfile(alias.ownerId))throw new SeaError(401,'session_required');
    return alias.ownerId;
  }
  private policyUntil(targetId:string,now=Date.now()):number|null {
    const row=this.rows<{expiresAt:number}>('SELECT MAX(expiresAt) AS expiresAt FROM sea_moderation_policies WHERE targetId = ? OR targetId IN (SELECT id FROM sea_identity_aliases WHERE ownerId = ?)',targetId,targetId)[0];
    return row&&row.expiresAt>now?row.expiresAt:null;
  }
  private assertWritable(id:string) {
    if(this.policyUntil(this.canonicalId(id)))throw new SeaError(403,'temporarily_restricted');
  }
  private operatorSummary():Response {
    const now=Date.now();
    const players=this.players().flatMap(player=>{
      const value=this.getProfile(player.id),pose=seaPose(player);
      return value&&pose?[{...profile(value),...pose}]:[];
    });
    const restrictions=new Map<string,ModerationPolicyRow>();
    for(const row of this.rows<ModerationPolicyRow>('SELECT targetId,expiresAt,reason FROM sea_moderation_policies WHERE targetId != ? AND expiresAt > ? ORDER BY expiresAt DESC,targetId','room',now)){
      const targetId=this.canonicalId(row.targetId);
      if(!restrictions.has(targetId))restrictions.set(targetId,{targetId,expiresAt:row.expiresAt,reason:row.reason});
    }
    return seaJson({connections:this.ctx.getWebSockets().length,limit:SEA_LIMITS.connections,lockedUntil:this.policyUntil('room',now),players,restrictions:[...restrictions.values()].sort((a,b)=>a.targetId.localeCompare(b.targetId))});
  }
  private async operatorAction(request:Request,operatorId:string):Promise<Response> {
    const body=await readSeaJson(request),kind=body.kind;
    const targeted=kind==='restrict'||kind==='release',timed=kind==='restrict'||kind==='lock';
    if(!isRoomId(body.actionId)||(typeof kind!=='string'||!['restrict','release','lock','unlock'].includes(kind))||(typeof body.reason!=='string'||!moderationReasons.has(body.reason))
      ||Object.keys(body).some(key=>!['actionId','kind','targetId','durationMinutes','reason'].includes(key))
      ||(targeted?!publicId(body.targetId):body.targetId!==undefined)
      ||(timed?![15,60,1440].includes(body.durationMinutes as number):body.durationMinutes!==undefined))throw new SeaError(400,'invalid_moderation_action');
    const actionId=body.actionId.toLowerCase();
    const payload=JSON.stringify({operatorId,actionId,kind,...(targeted?{targetId:body.targetId}:{}),...(timed?{durationMinutes:body.durationMinutes}:{}),reason:body.reason});
    const result=this.ctx.storage.transactionSync(()=>{
      const previous=this.rows<{payload:string;receipt:string}>('SELECT payload,receipt FROM sea_moderation_receipts WHERE actionId = ?',actionId)[0];
      if(previous){if(previous.payload!==payload)throw new SeaError(409,'action_mismatch');return {receipt:JSON.parse(previous.receipt) as ModerationReceipt,fresh:false};}
      const targetId=targeted?this.canonicalId(body.targetId as string):undefined;
      if(targetId&&!this.getProfile(targetId))throw new SeaError(404,'guest_not_found');
      const appliedAt=Date.now(),expiresAt=timed?appliedAt+(body.durationMinutes as number)*60000:null;
      // Every active canonical policy keeps one immutable undo receipt in
      // reserve. Renewals spend an ordinary slot; release/unlock consume the
      // reserve only when they actually remove that active policy. Alias rows
      // belong to the same policy and therefore need only one undo receipt.
      const activePolicies=new Set(this.rows<{targetId:string}>('SELECT targetId FROM sea_moderation_policies WHERE expiresAt > ?',appliedAt).map(row=>row.targetId==='room'?'room':this.canonicalId(row.targetId)));
      if(timed)activePolicies.add(targetId??'room');else activePolicies.delete(targetId??'room');
      const receiptCount=this.rows<{n:number}>('SELECT COUNT(*) AS n FROM sea_moderation_receipts')[0].n;
      if(receiptCount+1+activePolicies.size>MODERATION_RECEIPT_LIMIT)throw new SeaError(429,'moderation_limit');
      const receipt:ModerationReceipt={actionId,kind:kind as ModerationReceipt['kind'],...(targetId?{targetId}:{}),expiresAt,appliedAt};
      if(targetId)this.ctx.storage.sql.exec('UPDATE sea_moderation_policies SET expiresAt = 0 WHERE targetId IN (SELECT id FROM sea_identity_aliases WHERE ownerId = ?)',targetId);
      this.ctx.storage.sql.exec('INSERT INTO sea_moderation_policies(targetId,expiresAt,reason) VALUES(?,?,?) ON CONFLICT(targetId) DO UPDATE SET expiresAt=excluded.expiresAt,reason=excluded.reason',targetId??'room',expiresAt??0,body.reason as string);
      this.ctx.storage.sql.exec('INSERT INTO sea_moderation_receipts(actionId,payload,receipt) VALUES(?,?,?)',actionId,payload,JSON.stringify(receipt));
      return {receipt,fresh:true};
    });
    const restrictedTarget=result.receipt.targetId?this.canonicalId(result.receipt.targetId):undefined;
    if(kind==='restrict'&&restrictedTarget&&this.policyUntil(restrictedTarget)){
      for(const socket of this.ctx.getWebSockets()){
        const data=attachment(socket);
        if(!data)continue;
        let target:string;try{target=this.canonicalId(data.player.id);}catch{continue;}
        if(target===restrictedTarget){try{socket.close(4003,'temporarily_restricted');}catch{}}
      }
      this.broadcast({type:'players',players:this.players()});
    }
    return seaJson(result.receipt);
  }
  private async prepareReport(request:Request,principalId:string):Promise<Response> {
    const body=await readSeaJson(request);
    if(!isRoomId(body.reportId)||!publicId(body.targetId)||(typeof body.reason!=='string'||!reportReasons.has(body.reason))||Object.keys(body).some(key=>!['reportId','targetId','reason'].includes(key)))throw new SeaError(400,'invalid_report');
    const reportId=body.reportId.toLowerCase();
    const result=this.ctx.storage.transactionSync(()=>{
      const reporterId=this.canonicalId(principalId);
      if(!this.getProfile(reporterId))throw new SeaError(401,'session_required');
      const payload=JSON.stringify({targetId:body.targetId,reason:body.reason});
      const previous=this.rows<PreparedReport&{payload:string}>('SELECT * FROM sea_prepared_reports WHERE id = ?',reportId)[0];
      if(previous){
        if(previous.payload!==payload||this.canonicalId(previous.reporterId)!==reporterId)throw new SeaError(409,'report_mismatch');
        const {id,reporterId:originalReporterId,targetId,targetNickname,reason,createdAt}=previous;
        return {report:{id,reporterId:originalReporterId,targetId,targetNickname,reason,createdAt},fresh:false};
      }
      const targetId=this.canonicalId(body.targetId as string),target=this.getProfile(targetId);
      if(targetId===reporterId)throw new SeaError(400,'self_report');
      if(!target)throw new SeaError(404,'guest_not_found');
      const now=Date.now(),dayStart=Math.floor(now/REPORT_DAY_MS)*REPORT_DAY_MS;
      const quota=this.rows<{n:number}>('SELECT COUNT(*) AS n FROM sea_prepared_reports WHERE (reporterId = ? OR reporterId IN (SELECT id FROM sea_identity_aliases WHERE ownerId = ?)) AND createdAt >= ?',reporterId,reporterId,dayStart)[0];
      // Check the last report separately across midnight, so changing the date
      // cannot bypass the cooldown. Idempotent retries return above this check.
      const latest=this.rows<{lastAt:number}>('SELECT COALESCE(MAX(createdAt),0) AS lastAt FROM sea_prepared_reports WHERE reporterId = ? OR reporterId IN (SELECT id FROM sea_identity_aliases WHERE ownerId = ?)',reporterId,reporterId)[0].lastAt;
      if(quota.n>=5||(latest&&now-latest<REPORT_COOLDOWN_MS))throw new SeaError(429,'report_rate_limited');
      if(this.rows<{n:number}>('SELECT COUNT(*) AS n FROM sea_prepared_reports')[0].n>=PREPARED_REPORT_LIMIT)throw new SeaError(429,'report_limit');
      const report:PreparedReport={id:reportId,reporterId,targetId,targetNickname:target.nickname,reason:body.reason as string,createdAt:now};
      this.ctx.storage.sql.exec('INSERT INTO sea_prepared_reports(id,payload,reporterId,targetId,targetNickname,reason,createdAt) VALUES(?,?,?,?,?,?,?)',reportId,payload,reporterId,targetId,target.nickname,report.reason,now);
      return {report,fresh:true};
    });
    return seaJson({report:result.report},result.fresh?201:200);
  }
  private notifyGuest(id:string,event:Record<string,unknown>) {
    for(const socket of this.ctx.getWebSockets())if(attachment(socket)?.player.id===id)sendSocketEvent(socket,event);
  }
  private emptyRecoveryTarget(id:string):boolean {
    // A device may not have visited this room yet. An absent profile is empty,
    // but any existing identity links or private records still forbid merging.
    const old=this.getProfile(id);
    if(old&&(old.nextNumber!==1||old.nickname!==`여행자${id.slice(0,4)}`||old.gender!=='male'||old.color!=='cream'||seaBadge(undefined,id,old.badge)!==seaBadge(undefined,id)))return false;
    return !this.hasAlias(id)
      &&!this.isSledRider(id)&&this.sledLobby.waitingId!==id
      &&!this.boatReplies.hasRecipient(id)
      &&!this.evening.hasMemory(id)
      &&!this.wardrobe.hasRecord(id)
      &&!this.sledRecords.hasInboxIdentity(id)
      &&!this.rows('SELECT ownerId FROM sea_sled_bests WHERE ownerId = ?',id).length
      &&!this.rows('SELECT id FROM sea_identity_aliases WHERE ownerId = ? LIMIT 1',id).length
      &&!this.rows('SELECT id FROM sea_boats WHERE ownerId = ? LIMIT 1',id).length
      &&!this.rows('SELECT id FROM sea_mining_state WHERE id = ?',id).length
      &&!this.rows('SELECT id FROM sea_coin_wallet WHERE id = ?',id).length
      &&!this.rows('SELECT id FROM sea_skipping_attempts WHERE ownerId = ? LIMIT 1',id).length
      &&!this.rows('SELECT ownerId FROM sea_recovery_codes WHERE ownerId = ?',id).length;
  }
  private recoveryBudget(budgets:{id:string;limit:number;windowMs:number}[]):Response|undefined {
    const now=Date.now();
    const retry=this.ctx.storage.transactionSync(()=>{
      // Profile-free attempts can use new browser principals. Retain their
      // counters only for the enforced redemption window, including on denial.
      this.ctx.storage.sql.exec("DELETE FROM sea_recovery_limits WHERE id LIKE 'redeem:%' AND windowAt <= ?",now-SEA_RECOVERY_LIMITS.redeemWindowMs);
      const states=budgets.map(budget=>{
        const saved=this.rows<{windowAt:number;attempts:number}>('SELECT windowAt,attempts FROM sea_recovery_limits WHERE id = ?',budget.id)[0];
        const state=saved&&now>=saved.windowAt&&now-saved.windowAt<budget.windowMs?saved:{windowAt:now,attempts:0};
        return {...budget,...state};
      });
      const blocked=states.filter(state=>state.attempts>=state.limit);
      if(blocked.length)return Math.max(...blocked.map(state=>Math.max(1,Math.ceil((state.windowAt+state.windowMs-now)/1000))));
      for(const state of states)this.ctx.storage.sql.exec('INSERT INTO sea_recovery_limits(id,windowAt,attempts) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET windowAt=excluded.windowAt,attempts=excluded.attempts',state.id,state.windowAt,state.attempts+1);
      return 0;
    });
    if(!retry)return;
    const response=seaFailure(429,'recovery_rate_limited');response.headers.set('Retry-After',String(retry));return response;
  }
  private async recover(request:Request,principalId:string):Promise<Response> {
    const body=await readSeaJson(request);
    if((body.action!=='create'&&body.action!=='redeem')||Object.keys(body).some(key=>key!=='action'&&(body.action!=='redeem'||key!=='code')))throw new SeaError(400,'invalid_recovery_action');
    const id=this.canonicalId(principalId);
    if(body.action==='create'){
      if(!this.getProfile(id))throw new SeaError(401,'session_required');
      const limited=this.recoveryBudget([{id:`create:${id}`,limit:SEA_RECOVERY_LIMITS.creates,windowMs:SEA_RECOVERY_LIMITS.createWindowMs}]);
      if(limited)return limited;
      const code=`osey-${newGuestToken()}`,codeHash=await recoveryCodeHash(code),expiresAt=Date.now()+SEA_RECOVERY_LIMITS.ttlMs;
      this.ctx.storage.transactionSync(()=>{
        const ownerId=this.canonicalId(principalId);
        this.ctx.storage.sql.exec('INSERT INTO sea_recovery_codes(ownerId,codeHash,expiresAt) VALUES(?,?,?) ON CONFLICT(ownerId) DO UPDATE SET codeHash=excluded.codeHash,expiresAt=excluded.expiresAt',ownerId,codeHash,expiresAt);
      });
      return seaJson({code,expiresAt});
    }
    const codeHash=typeof body.code==='string'&&/^osey-[a-f0-9]{64}$/.test(body.code)?await recoveryCodeHash(body.code):undefined;
    const receipt=codeHash?this.rows<{codeHash:string;expiresAt:number}>('SELECT codeHash,expiresAt FROM sea_recovery_receipts WHERE principalId = ?',principalId)[0]:undefined;
    if(receipt&&receipt.codeHash===codeHash&&receipt.expiresAt>Date.now()&&this.hasAlias(principalId))return seaJson({recovered:true});
    const limited=this.recoveryBudget([{id:`redeem:${principalId}`,limit:SEA_RECOVERY_LIMITS.redeems,windowMs:SEA_RECOVERY_LIMITS.redeemWindowMs},{id:'redeem:room',limit:SEA_RECOVERY_LIMITS.roomRedeems,windowMs:SEA_RECOVERY_LIMITS.redeemWindowMs}]);
    if(limited)return limited;
    if(!codeHash)throw new SeaError(400,'recovery_invalid');
    this.ctx.storage.transactionSync(()=>{
      const row=this.rows<RecoveryRow>('SELECT ownerId,codeHash,expiresAt FROM sea_recovery_codes WHERE codeHash = ?',codeHash)[0];
      if(!row||row.expiresAt<=Date.now()||row.ownerId===principalId||this.canonicalId(row.ownerId)!==row.ownerId||!this.getProfile(row.ownerId))throw new SeaError(400,'recovery_invalid');
      if(this.canonicalId(principalId)!==principalId||!this.emptyRecoveryTarget(principalId))throw new SeaError(409,'recovery_target_not_empty');
      this.ctx.storage.sql.exec('INSERT INTO sea_identity_aliases(id,ownerId) VALUES(?,?)',principalId,row.ownerId);
      this.ctx.storage.sql.exec('DELETE FROM sea_recovery_codes WHERE ownerId = ? AND codeHash = ?',row.ownerId,codeHash);
      this.ctx.storage.sql.exec('INSERT INTO sea_recovery_receipts(principalId,codeHash,expiresAt) VALUES(?,?,?)',principalId,codeHash,Date.now()+SEA_RECOVERY_LIMITS.redeemWindowMs);
    });
    // Existing target sockets cannot keep writing under the now-retired local
    // profile. A reconnect resolves to the same canonical avatar as the owner.
    for(const socket of this.ctx.getWebSockets())if(attachment(socket)?.player.id===principalId){try{socket.close(1000,'identity_recovered');}catch{}}
    this.broadcast({type:'players',players:this.players()});
    return seaJson({recovered:true});
  }
  private boats(): OwnBoat[] { return this.rows<OwnBoat>('SELECT * FROM sea_boats ORDER BY createdAt, id').map(boat=>({...publicBoat(boat),text:boat.text})); }
  private coinWallet(id:string):CoinWallet {
    return this.rows<CoinWallet>('SELECT * FROM sea_coin_wallet WHERE id = ?',id)[0]??{id,balance:0,dayKey:'',dailyUsed:0,best10:0,lastResult:'',lastAt:0};
  }
  private saveCoinWallet(row:CoinWallet) {
    this.ctx.storage.sql.exec('INSERT INTO sea_coin_wallet(id,balance,dayKey,dailyUsed,best10,lastResult,lastAt) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET balance=excluded.balance,dayKey=excluded.dayKey,dailyUsed=excluded.dailyUsed,best10=excluded.best10,lastResult=excluded.lastResult,lastAt=excluded.lastAt',row.id,row.balance,row.dayKey,row.dailyUsed,row.best10,row.lastResult,row.lastAt);
  }
  private creditMiningCoin(id:string,actionId:string,now:number) {
    const key=id+':mine:'+actionId;
    if(this.rows('SELECT id FROM sea_coin_ledger WHERE id = ?',key).length)return;
    if(this.rows<{n:number}>('SELECT COUNT(*) AS n FROM sea_coin_ledger')[0].n>=SKIPPING_LEDGER_LIMIT)throw new SeaError(409,'skipping_storage_full');
    const wallet=this.coinWallet(id),delta=wallet.balance<SKIPPING_COIN_CAP?1:0;
    this.ctx.storage.sql.exec('INSERT INTO sea_coin_ledger(id,ownerId,delta,reason,createdAt) VALUES(?,?,?,?,?)',key,id,delta,'mining',now);
    if(delta)this.saveCoinWallet({...wallet,balance:wallet.balance+delta});
  }
  private expireSkipping(now:number) {
    this.ctx.storage.sql.exec("UPDATE sea_skipping_attempts SET status='expired' WHERE status='ready' AND expiresAt <= ?",now);
  }
  private skippingAttempt(row:SkippingRow):SkippingAttempt {
    return {id:row.id,mode:row.mode,createdAt:row.createdAt,expiresAt:row.expiresAt,spot:SKIPPING_SPOTS.find(spot=>spot.id===row.spotId)!,seed:row.seed};
  }
  private skippingResult(value:string):SkippingResult|null {
    try{return value?JSON.parse(value) as SkippingResult:null;}catch{return null;}
  }
  private skippingState(id:string,now=Date.now()) {
    this.expireSkipping(now);
    const wallet=this.coinWallet(id),active=this.rows<SkippingRow>("SELECT * FROM sea_skipping_attempts WHERE ownerId = ? AND status='ready' ORDER BY createdAt DESC LIMIT 1",id)[0];
    const weekKey=skippingWeekKey(now),dayKey=skippingDayKey(now);
    const rows=this.rows<{id:string;nickname:string;color:string;distance10:number;at:number}>('SELECT s.id,p.nickname,p.color,s.distance10,s.at FROM sea_skipping_scores s JOIN sea_profiles p ON p.id=s.id WHERE s.weekKey = ? ORDER BY s.distance10 DESC,s.at,s.id',weekKey);
    let rank=1;const ranked=rows.map((row,index)=>{if(index&&row.distance10!==rows[index-1].distance10)rank=index+1;return {...row,rank};});
    const own=ranked.find(row=>row.id===id),title=own?.rank===1?'이번 주 물수제비 달인':null;
    return {coins:Math.max(0,wallet.balance-(active?.mode==='coin'?1:0)),dailyRemaining:Math.max(0,SKIPPING_DAILY_LIMIT-(wallet.dayKey===dayKey?wallet.dailyUsed:0)),bestDistance:wallet.best10/10,weekKey,
      leaders:ranked.slice(0,10).map(row=>({rank:row.rank,nickname:row.nickname,color:row.color,distance:row.distance10/10,...(row.rank===1?{title:'이번 주 물수제비 달인'}:{})})),myRank:own?.rank??null,title,
      active:active?this.skippingAttempt(active):null,lastResult:this.skippingResult(wallet.lastResult)};
  }
  private notifySkipping(id:string) {
    const message=JSON.stringify({type:'skipping-state',skipping:this.skippingState(id)});
    for(const socket of this.ctx.getWebSockets())if(attachment(socket)?.player.id===id){try{socket.send(message);}catch{}}
  }
  private skippingEffects(now=Date.now()) {
    return this.rows<{result:string}>("SELECT result FROM sea_skipping_attempts WHERE status='complete' AND committedAt > ? ORDER BY committedAt DESC LIMIT 12",now-(SKIPPING_DURATION+.5)*1000).flatMap(row=>{const result=this.skippingResult(row.result);return result?[{type:'skipping-throw',...result}]:[];});
  }
  private travelSkipping(id:string,attempt:SkippingAttempt,now:number) {
    this.cancelMining(this.miningRow(id));
    const player:SeaPlayer={...profile(this.getProfile(id)!),x:attempt.spot.x,z:attempt.spot.z,rotation:attempt.spot.rotation,moving:false};
    this.saveRestingPose(player,now);this.broadcastArrival(player,'skipping',now);
  }
  private async skippingAction(request:Request,id:string):Promise<Response> {
    if(request.method==='GET')return seaJson({skipping:this.skippingState(id)});
    if(request.method!=='POST')return seaFailure(405,'method_not_allowed');
    this.assertWritable(id);
    const body=await readSeaJson(request),now=Date.now();
    id=this.canonicalId(request.headers.get('x-sea-guest-id')!);this.assertWritable(id);
    if(body.action==='challenge-create'){
      const own=typeof body.attemptId==='string'&&isRoomId(body.attemptId)
        ? this.rows<SkippingRow>("SELECT * FROM sea_skipping_attempts WHERE id = ? AND ownerId = ? AND status='complete'",body.attemptId.toLowerCase(),id)[0] : undefined;
      const last=this.skippingResult(this.coinWallet(id).lastResult);
      const saved=own?this.skippingResult(own.result):last?.id===body.attemptId?last:null;
      return seaJson({challenge:this.ctx.storage.transactionSync(()=>this.skippingChallenges.create(id,body,saved,now))});
    }
    if(body.action==='challenge-read')return seaJson({challenge:this.skippingChallenges.read(id,body,now)});
    if(typeof body.action!=='string'||!['prepare','commit','cancel'].includes(body.action))throw new SeaError(400,'invalid_skipping_action');
    const allowed=body.action==='prepare'?['action','requestId','mode','challengeToken']:body.action==='commit'?['action','attemptId','aim','power','angle','spin']:['action','attemptId'];
    if(Object.keys(body).some(key=>!allowed.includes(key)))throw new SeaError(400,'invalid_skipping_action');
    this.settleSledActivity(now);
    if(body.action!=='cancel'&&this.isSledRider(id))throw new SeaError(409,'skipping_busy');
    if(body.action==='prepare'){
      if(!isRoomId(body.requestId)||typeof body.mode!=='string'||!['practice','daily','coin','challenge'].includes(body.mode)||(body.mode!=='challenge'&&Object.hasOwn(body,'challengeToken')))throw new SeaError(400,'invalid_skipping_action');
      const requestId=body.requestId.toLowerCase(),mode=body.mode as SkippingMode;
      const result=this.ctx.storage.transactionSync(()=>{
        this.expireSkipping(now);
        const old=this.rows<SkippingRow>('SELECT * FROM sea_skipping_attempts WHERE ownerId = ? AND requestId = ?',id,requestId)[0];
        if(old){
          if(old.mode!==mode)throw new SeaError(409,'skipping_request_mismatch');
          if(old.status!=='ready')throw new SeaError(409,'skipping_attempt_expired');
          if(mode==='challenge'&&this.skippingChallenges.tokenForAttempt(old.id)!==body.challengeToken)throw new SeaError(409,'skipping_request_mismatch');
          return {attempt:this.skippingAttempt(old),fresh:false};
        }
        if(!this.liveGuest(id,now))throw new SeaError(409,'skipping_live_required');
        if(this.rows("SELECT id FROM sea_skipping_attempts WHERE ownerId = ? AND status='ready'",id).length)throw new SeaError(409,'skipping_busy');
        const wallet=this.coinWallet(id),used=wallet.dayKey===skippingDayKey(now)?wallet.dailyUsed:0;
        const lastThrow=this.rows<{at:number}>("SELECT committedAt AS at FROM sea_skipping_attempts WHERE ownerId = ? AND status='complete' ORDER BY committedAt DESC LIMIT 1",id)[0]?.at??0;
        const lastAt=Math.max(wallet.lastAt,lastThrow);
        if(lastAt>0&&now-lastAt<SKIPPING_DURATION*1000)throw new SeaError(409,'skipping_replay_active');
        const challenge=mode==='challenge'?this.skippingChallenges.prepare(id,body.challengeToken,now):null;
        if(mode==='coin'&&wallet.balance<1)throw new SeaError(409,'skipping_coin_required');
        if(mode==='daily'&&used>=SKIPPING_DAILY_LIMIT)throw new SeaError(409,'skipping_daily_limit');
        const bodies=this.players().filter(player=>player.id!==id).map(playerPosePosition);
        const claimed=this.rows<SkippingRow>("SELECT * FROM sea_skipping_attempts WHERE status='ready'").map(row=>row.spotId);
        const spot=SKIPPING_SPOTS.find(point=>!claimed.includes(point.id)&&isStandable(point.x,point.z,bodies));
        if(!spot)throw new SeaError(409,'skipping_spots_full');
        // Keep short-lived retry receipts, not an unlimited history. The latest
        // confirmed result and personal best remain in the owner's wallet.
        this.ctx.storage.sql.exec("DELETE FROM sea_skipping_attempts WHERE status!='ready' AND createdAt < ?",now-7*86400000);
        this.ctx.storage.sql.exec("DELETE FROM sea_skipping_attempts WHERE ownerId = ? AND status!='ready' AND id NOT IN (SELECT id FROM sea_skipping_attempts WHERE ownerId = ? ORDER BY createdAt DESC LIMIT ?)",id,id,SKIPPING_GUEST_RECEIPTS);
        if(this.rows<{n:number}>('SELECT COUNT(*) AS n FROM sea_skipping_attempts')[0].n>=SKIPPING_ROOM_ATTEMPTS)throw new SeaError(409,'skipping_storage_full');
        const dayKey=skippingDayKey(now),dayEnd=Date.parse(dayKey+'T00:00:00Z')+86400000-9*3600000;
        const attemptWindow = mode === 'practice' || mode === 'challenge' ? SKIPPING_PRACTICE_ATTEMPT_MS : SKIPPING_ATTEMPT_MS;
        const attempt:SkippingAttempt={id:crypto.randomUUID(),mode,createdAt:now,expiresAt:Math.min(now+attemptWindow,challenge?.expiresAt??dayEnd),spot,seed:challenge?.seed??skippingSeed(dayKey)};
        this.ctx.storage.sql.exec("INSERT INTO sea_skipping_attempts(id,ownerId,requestId,mode,status,createdAt,expiresAt,spotId,seed) VALUES(?,?,?,?,?,?,?,?,?)",attempt.id,id,requestId,mode,'ready',now,attempt.expiresAt,spot.id,attempt.seed);
        if(challenge)this.skippingChallenges.bind(attempt.id,challenge.token,id);
        return {attempt,fresh:true};
      });
      if(result.fresh)this.travelSkipping(id,result.attempt,now);
      this.notifySkipping(id);return seaJson({attempt:result.attempt,skipping:this.skippingState(id,now)});
    }
    if(!isRoomId(body.attemptId))throw new SeaError(400,'invalid_skipping_action');
    if(body.action==='commit'&&!skippingInput(body))throw new SeaError(400,'invalid_skipping_input');
    const attemptId=body.attemptId.toLowerCase();
    const outcome=this.ctx.storage.transactionSync(()=>{
      this.expireSkipping(now);
      const row=this.rows<SkippingRow>('SELECT * FROM sea_skipping_attempts WHERE id = ? AND ownerId = ?',attemptId,id)[0];
      if(!row)throw new SeaError(404,'skipping_attempt_missing');
      if(body.action==='cancel') {
        if(row.status==='ready'){
          this.ctx.storage.sql.exec("UPDATE sea_skipping_attempts SET status='cancelled' WHERE id = ?",row.id);
          if(row.mode==='challenge')this.skippingChallenges.release(row.id);
        }
        return {result:null,fresh:false};
      }
      if(row.status==='complete')return {result:this.skippingResult(row.result),fresh:false};
      if(row.status!=='ready')throw new SeaError(409,'skipping_attempt_expired');
      // Historical receipts and unranked practice keep their old controls.
      // New score/coin attempts cannot omit the two skill inputs for a free perfect score.
      const challengeVersion=row.mode==='challenge'?this.skippingChallenges.versionForAttempt(row.id):null;
      if(row.mode!=='practice'&&challengeVersion!==1&&(!Object.hasOwn(body,'angle')||!Object.hasOwn(body,'spin')))throw new SeaError(409,'skipping_controls_required');
      if(now-row.createdAt<120)throw new SeaError(409,'skipping_not_ready');
      const live=this.liveGuest(id,now),spot=SKIPPING_SPOTS.find(point=>point.id===row.spotId)!;
      if(!live)throw new SeaError(409,'skipping_live_required');
      const bodyPosition=playerPosePosition(live.player);
      if(live.player.moving||live.player.action||Math.hypot(bodyPosition.x-spot.x,bodyPosition.z-spot.z)>1.2)throw new SeaError(409,'skipping_spot_required');
      const wallet=this.coinWallet(id),dayKey=skippingDayKey(now),used=wallet.dayKey===dayKey?wallet.dailyUsed:0;
      if(row.mode==='coin'&&wallet.balance<1)throw new SeaError(409,'skipping_coin_required');
      if(row.mode==='daily'&&used>=SKIPPING_DAILY_LIMIT)throw new SeaError(409,'skipping_daily_limit');
      const ranked=(row.mode==='daily'||row.mode==='coin')&&used<SKIPPING_DAILY_LIMIT;
      const resolved=resolveSkippingThrow(challengeVersion===1?{aim:body.aim,power:body.power}:body,row.seed)!;
      const owner=this.getProfile(id)!;
      const result:SkippingResult={id:row.id,playerId:id,at:now/1000,spot,mode:row.mode,...resolved,ranked,color:owner.color,nickname:owner.nickname};
      if(row.mode==='coin'){
        if(this.rows<{n:number}>('SELECT COUNT(*) AS n FROM sea_coin_ledger')[0].n>=SKIPPING_LEDGER_LIMIT)throw new SeaError(409,'skipping_storage_full');
        this.ctx.storage.sql.exec('INSERT INTO sea_coin_ledger(id,ownerId,delta,reason,createdAt) VALUES(?,?,?,?,?)',id+':throw:'+row.id,id,-1,'skipping',now);
      }
      if(row.mode==='challenge')this.skippingChallenges.complete(id,row.id,result,now);
      else this.saveCoinWallet({...wallet,balance:wallet.balance-(row.mode==='coin'?1:0),dayKey,dailyUsed:used+(ranked?1:0),best10:Math.max(wallet.best10,Math.round(result.distance*10)),lastResult:JSON.stringify(result),lastAt:now});
      this.ctx.storage.sql.exec("UPDATE sea_skipping_attempts SET status='complete',result=?,committedAt=? WHERE id = ?",JSON.stringify(result),now,row.id);
      if(ranked){
        const week=skippingWeekKey(now);this.ctx.storage.sql.exec('INSERT INTO sea_skipping_scores(weekKey,id,distance10,attemptId,at) VALUES(?,?,?,?,?) ON CONFLICT(weekKey,id) DO UPDATE SET distance10=excluded.distance10,attemptId=excluded.attemptId,at=excluded.at WHERE excluded.distance10 > sea_skipping_scores.distance10',week,id,Math.round(result.distance*10),row.id,now);
        this.ctx.storage.sql.exec('DELETE FROM sea_skipping_scores WHERE weekKey < ?',skippingWeekKey(now-8*7*86400000));
      }
      return {result,fresh:true};
    });
    if(outcome.fresh&&outcome.result)this.broadcast({type:'skipping-throw',...outcome.result});
    if(outcome.result)this.wardrobe.refresh(id,{skipping20m:Number.isFinite(outcome.result.distance)&&outcome.result.distance>=20});
    const challenge=outcome.result?.mode==='challenge'?this.skippingChallenges.forAttempt(id,attemptId,now):null;
    this.notifySkipping(id);return seaJson({skipping:this.skippingState(id,now),...(outcome.result?{result:outcome.result}:{}),...(challenge?{challenge}:{})});
  }
  private miningRow(id:string):MiningRow { return this.rows<MiningRow>('SELECT * FROM sea_mining_state WHERE id = ?',id)[0]??{id,available:0,activeActionId:'',startedAt:0,endsAt:0,lastActionId:'',lastResult:''}; }
  private saveMining(row:MiningRow) {
    this.ctx.storage.sql.exec('INSERT INTO sea_mining_state(id,available,activeActionId,startedAt,endsAt,lastActionId,lastResult) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET available=excluded.available,activeActionId=excluded.activeActionId,startedAt=excluded.startedAt,endsAt=excluded.endsAt,lastActionId=excluded.lastActionId,lastResult=excluded.lastResult',row.id,row.available,row.activeActionId,row.startedAt,row.endsAt,row.lastActionId,row.lastResult);
  }
  private liveGuest(id:string,now:number):SocketAttachment|undefined {
    return this.ctx.getWebSockets().map(attachment).filter((data):data is SocketAttachment=>data?.player.id===id&&Number.isFinite(data.lastPoseAt)&&now>=data.lastPoseAt&&now-data.lastPoseAt<MINING_LIVE_MS).sort((a,b)=>b.lastPoseAt-a.lastPoseAt)[0];
  }
  private activeMining(row:MiningRow):MiningActive|undefined {
    return isRoomId(row.activeActionId)&&Number.isFinite(row.startedAt)&&row.endsAt-row.startedAt===MINING_DURATION_MS?{actionId:row.activeActionId,startedAt:row.startedAt,endsAt:row.endsAt}:undefined;
  }
  private miningState(row:MiningRow):MiningState { const active=this.activeMining(row);return {available:row.available===1,...(active?{active}:{})}; }
  private notifyMining(id:string,mining:MiningState,completedActionId?:string) {
    const message=JSON.stringify({type:'mining-reward',mining,...(completedActionId?{completedActionId}:{})});
    for(const socket of this.ctx.getWebSockets())if(attachment(socket)?.player.id===id){try{socket.send(message);}catch{}}
  }
  private clearMiningPose(id:string) {
    let player:SeaPlayer|undefined;
    for(const socket of this.ctx.getWebSockets()) {
      const data=attachment(socket);
      if(data?.player.id!==id||data.player.action!=='mine')continue;
      const {action,actionProgress,actionId,...rest}=data.player;
      player={...rest,moving:false};socket.serializeAttachment({...data,player});
    }
    if(player)this.broadcast({type:'pose',player});
  }
  private cancelMining(row:MiningRow):MiningRow {
    if(!row.activeActionId)return row;
    const next={...row,activeActionId:'',startedAt:0,endsAt:0,lastActionId:row.activeActionId,lastResult:'cancelled'};
    this.saveMining(next);this.clearMiningPose(row.id);this.notifyMining(row.id,this.miningState(next));return next;
  }
  private currentMining(id:string,now=Date.now()):MiningRow {
    const row=this.miningRow(id);
    return row.activeActionId&&!this.liveGuest(id,now)?this.cancelMining(row):row;
  }
  private saveRestingPose(player:SeaPlayer,now:number) {
    const {action,actionProgress,actionId,seatId,seatLeaving,emote,running,...base}=player;
    const resting=seaPose({...base,moving:false,...(action==='sit'?{action,actionProgress:1,seatId}:{})});
    if(resting)this.ctx.storage.sql.exec('INSERT INTO sea_resting_poses(id,pose,updatedAt) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET pose=excluded.pose,updatedAt=excluded.updatedAt',player.id,JSON.stringify(resting),now);
  }
  private savedPose(id: string, players: SeaPlayer[]) {
    const row = this.rows<{pose:string}>('SELECT pose FROM sea_resting_poses WHERE id = ?',id)[0];
    if (!row) return;
    try {
      let pose = seaPose(JSON.parse(row.pose));
      if (!pose) return;
      if (pose.action === 'emote'||pose.action==='mine') { const {action,actionProgress,actionId,emote,...rest}=pose; pose=seaPose({...rest,moving:false}); }
      if (!pose) return;
      if (pose.action === 'sit' && players.some(player=>player.id!==id&&player.action==='sit'&&player.seatId===pose.seatId)) return;
      const resting=playerPosePosition(pose);
      if (this.reservedSledLanding(id).some(point=>Math.hypot(point.x-resting.x,point.z-resting.z)<PLAYER_CLEARANCE)) return;
      if (players.some(player=>{const body=playerPosePosition(player);return player.id!==id&&Math.hypot(body.x-resting.x,body.z-resting.z)<PLAYER_CLEARANCE;})) return;
      return pose;
    } catch { return; }
  }
  private blockVerification(now:number):BlockVerification {
    const row=this.rows<BlockRoundRow>('SELECT roundId,endsAt,results FROM sea_block_round WHERE slot = 1 AND endsAt > ?',now)[0];
    return row ? readBlockVerification({type:'block-verification',...row,results:JSON.parse(row.results)})??emptyVerification : emptyVerification;
  }
  private verifyBlock(socket:SeaSocket,player:SeaPlayer,value:Record<string,unknown>,now:number) {
    const node=blockVerificationNode(value.nodeId);
    if(!node||Object.keys(value).some(key=>key!=='type'&&key!=='nodeId')){
      sendSocketEvent(socket,{type:'block-verify-error',reason:'node'});return;
    }
    const reject=(reason:string)=>sendSocketEvent(socket,{type:'block-verify-error',nodeId:node.id,reason});
    if(nearbyBlockVerificationNode(playerPosePosition(player))?.id!==node.id)return reject('distance');
    const state=this.blockVerification(now);
    if(state.results.some(result=>this.canonicalId(result.playerId)===player.id))return reject('duplicate');
    if(state.results.some(result=>result.nodeId===node.id))return reject('occupied');
    if(!verifiesParkCandidate())return reject('unavailable');
    const results=[...state.results,{nodeId:node.id,playerId:player.id,verdict:'valid' as const}];
    const roundId=state.roundId??crypto.randomUUID();
    const endsAt=now+(results.length===BLOCK_VERIFICATION_NODES.length?BLOCK_RESULT_MS:BLOCK_ROUND_MS);
    this.ctx.storage.sql.exec('INSERT INTO sea_block_round VALUES (1,?,?,?) ON CONFLICT(slot) DO UPDATE SET roundId=excluded.roundId,endsAt=excluded.endsAt,results=excluded.results',roundId,endsAt,JSON.stringify(results));
    const scheduled=this.scheduleRoomAlarm();
    this.broadcast({type:'block-verification',roundId,endsAt,results});
    return scheduled;
  }
  private scheduleRoomAlarm() {
    const blockEnd=this.rows<{endsAt:number}>('SELECT endsAt FROM sea_block_round WHERE slot = 1')[0]?.endsAt??Infinity;
    const next=Math.min(blockEnd,this.sledEnd,this.sledLobby.expiresAt??Infinity,this.sledResult?this.sledResult.serverNow+SLED_REMATCH_MS:Infinity,this.sledRecords.nextInboxExpiry());
    if(Number.isFinite(next))return this.ctx.storage.setAlarm?.(next);
  }
  alarm() {
    const now=Date.now();
    this.settleSledActivity(now);
    this.expireSledInbox(now);
    const row=this.rows<{endsAt:number}>('SELECT endsAt FROM sea_block_round WHERE slot = 1')[0];
    if(row&&row.endsAt<=now){
      this.ctx.storage.sql.exec('DELETE FROM sea_block_round WHERE slot = 1');
      this.broadcast(emptyVerification);
    }
    return this.scheduleRoomAlarm();
  }
  private checkpointSled(state:SledCheckpoint={race:this.sledRace,lobby:this.sledLobby,result:this.sledResult,challengeRun:this.sledChallengeRun}) {
    if(!state.race&&!state.lobby.waitingId&&!state.result){
      this.ctx.storage.sql.exec('DELETE FROM sea_sled_activity WHERE slot = 1');return;
    }
    this.ctx.storage.sql.exec('INSERT INTO sea_sled_activity VALUES (1,?) ON CONFLICT(slot) DO UPDATE SET value=excluded.value',JSON.stringify(state));
  }
  private sledFinishDeadline(race:SledRace) {
    const samples=sampleSledRace(race,SLED_RACE.maxMs);
    const latest=Math.max(...samples.map(sample=>sample.finishMs===null?SLED_RACE.maxMs:sample.finishMs+SLED_RACE.afterFinishMs));
    return race.startedAt+Math.ceil(Math.min(SLED_RACE.maxMs,latest));
  }
  private isSledRider(id:string) {
    return this.sledRace?.riders.some(rider=>rider.playerId===id)===true;
  }
  private reservedSledLanding(guestId:string) {
    return this.sledRace&&!this.isSledRider(guestId)?sledLandingPoints:[];
  }
  private broadcastSled(event:Record<string,unknown>,currentOnly:boolean) {
    if(!currentOnly){this.broadcast(event);return;}
    for(const socket of this.ctx.getWebSockets()){
      if(attachment(socket)?.sledCourseRevision===SLED_COURSE_REVISION)sendSocketEvent(socket,event);
    }
  }
  private sendSledLobby(now:number) {
    this.broadcastSled({type:'sled-lobby',...this.sledLobby,serverNow:now},this.sledLobby.waitingId!==null);
  }
  private hasRegisteredSledSocket(id:string,except?:SeaSocket) {
    return this.ctx.getWebSockets().some(socket=>{
      if(socket===except)return false;
      const peer=attachment(socket);
      return peer?.player.id===id&&peer.sledCourseRevision===SLED_COURSE_REVISION;
    });
  }
  private withdrawSledReady(id:string,now:number) {
    if(this.sledLobby.waitingId!==id)return;
    this.sledLobby=emptySledLobby;
    this.checkpointSled();this.sendSledLobby(now);
    return this.scheduleRoomAlarm();
  }
  private sledEligibility(player:SeaPlayer,now:number) {
    if(!isNearSledStart(player)||!isStandable(player.x,player.z))return 'approach';
    if(player.moving||player.action||this.activeMining(this.miningRow(player.id))||this.rows("SELECT id FROM sea_skipping_attempts WHERE ownerId = ? AND status='ready' AND expiresAt > ?",player.id,now).length)return 'unavailable';
  }
  private requestSledRematch(socket:SeaSocket,data:SocketAttachment,value:Record<string,unknown>,now:number) {
    if(Object.keys(value).length!==2||!Number.isFinite(value.startedAt))return;
    const reject=(reason:string)=>sendSocketEvent(socket,{type:'sled-blocked',reason});
    if(data.sledCourseRevision!==SLED_COURSE_REVISION)return reject('update');
    const result=this.sledResult,id=data.player.id;
    if(this.sledRace)return reject('busy');
    if(this.sledLobby.resultAt===value.startedAt){
      if(this.sledLobby.invitedId===id){
        return this.startSledRide(socket,data,{type:'sled-ready'},now);
      }
      if(this.sledLobby.waitingId===id){
        sendSocketEvent(socket,{type:'sled-lobby',...this.sledLobby,serverNow:now});return;
      }
    }
    if(!result||result.mode!=='race'||result.startedAt!==value.startedAt||result.results.length!==2||
      !result.results.some(row=>row.playerId===id))return reject('expired');
    if(this.sledLobby.waitingId)return reject('busy');
    const player=this.players().find(row=>row.id===id)??data.player;
    const ineligible=this.sledEligibility(player,now);
    if(ineligible)return reject(ineligible);
    const opponent=result.results.find(row=>row.playerId!==id)!.playerId;
    if(!this.getProfile(opponent)||this.hasAlias(opponent)||this.policyUntil(opponent,now))return reject('expired');
    this.sledLobby={waitingId:id,invitedId:opponent,resultAt:result.startedAt,expiresAt:now+SLED_WAIT_MS,courseRevision:SLED_COURSE_REVISION};
    this.checkpointSled();this.sendSledLobby(now);
    return this.scheduleRoomAlarm();
  }
  private requestSledChallenge(socket:SeaSocket,data:SocketAttachment,value:Record<string,unknown>,now:number) {
    if(Object.keys(value).length!==2||!isSledChallengeToken(value.token))return;
    const reject=(reason:string)=>sendSocketEvent(socket,{type:'sled-blocked',reason});
    if(data.sledCourseRevision!==SLED_COURSE_REVISION)return reject('update');
    // A challenge never takes over a pending pair, including the requester's own wait.
    if(this.sledLobby.waitingId)return reject('busy');
    if(this.sledRace){
      if(this.isSledRider(data.player.id)&&this.sledRace.ghost?.token===value.token)sendSocketEvent(socket,{type:'sled-race',race:this.sledRace,serverNow:now});
      else reject('busy');
      return;
    }
    let admitted;
    try{admitted=this.sledRecords.admit(data.player.id,value.token,now);}catch(error){return reject(error instanceof SeaError&&error.status===404?'missing':'expired');}
    const {challenge,ownerId}=admitted;
    return this.startSledRide(socket,data,{type:'sled-start'},now,{token:challenge.token,expiresAt:challenge.expiresAt,record:challenge.record},ownerId);
  }
  private startSledRide(socket:SeaSocket,data:SocketAttachment,value:Record<string,unknown>,now:number,ghost?:SledGhost,challengeOwnerId?:string) {
    if(Object.keys(value).some(key=>key!=='type'))return;
    const reject=(reason:string)=>sendSocketEvent(socket,{type:'sled-blocked',reason});
    if(data.sledCourseRevision!==SLED_COURSE_REVISION)return reject('update');
    const guest=data.player;
    if(this.sledRace){
      if(this.isSledRider(guest.id))sendSocketEvent(socket,{type:'sled-race',race:this.sledRace,serverNow:now});
      else reject('busy');
      return;
    }
    const mode=value.type==='sled-ready'?'race':'solo';
    if(this.sledLobby.invitedId&&guest.id!==this.sledLobby.waitingId&&guest.id!==this.sledLobby.invitedId)return reject('reserved');
    const players=this.players(),player=players.find(item=>item.id===guest.id)??guest;
    const ineligible=this.sledEligibility(player,now);
    if(ineligible)return reject(ineligible);
    const waitingId=this.sledLobby.waitingId;
    let waiting=players.find(item=>item.id===waitingId);
    if(waitingId){
      const unavailable=waiting ? this.sledEligibility(waiting,now) : !this.getProfile(waitingId)||this.hasAlias(waitingId)||this.policyUntil(waitingId,now);
      if(unavailable){
        void this.withdrawSledReady(waitingId,now);waiting=undefined;
      }else if(!waiting||!this.hasRegisteredSledSocket(waitingId)){
        // A mobile share can leave the waiting rider without a registered socket until they return.
        return reject(mode==='race'?'waiting-reconnect':'busy');
      }
    }
    if(mode==='solo'&&waiting&&waiting.id!==player.id)return reject('busy');
    if(mode==='race'&&(!waiting||waiting.id===player.id)){
      if(!waiting){
        this.sledLobby={waitingId:player.id,expiresAt:now+SLED_WAIT_MS,courseRevision:SLED_COURSE_REVISION};
        this.checkpointSled();this.sendSledLobby(now);
        return this.scheduleRoomAlarm();
      }
      sendSocketEvent(socket,{type:'sled-lobby',...this.sledLobby,serverNow:now});return;
    }
    const participants=mode==='race'&&waiting?[waiting,player].sort((a,b)=>a.x-b.x||a.id.localeCompare(b.id)):[player];
    const others=players.filter(item=>!participants.includes(item));
    const bodies=others.map(playerPosePosition);
    const landingBusy=bodies.some(body=>sledLandingPoints.some(point=>Math.hypot(point.x-body.x,point.z-body.z)<PLAYER_CLEARANCE));
    if(landingBusy)return reject('busy');
    const riders:SledRace['riders']=[];
    for(const [index,item] of participants.entries()){
      const slot=index===0?0:1;
      const recordedRider=ghost?.record.race.riders[ghost.record.riderSlot];
      const recordedStart=recordedRider?.start??(ghost?.record.race.mode==='race'?SLED_RACE.starts[ghost.record.riderSlot]:SLED_COURSE.start);
      const starts=mode==='race'?[SLED_RACE.starts[slot]]:ghost
        ? [recordedStart]
        : [SLED_COURSE.start,...SLED_RACE.starts];
      const start=starts.find(point=>!resolvePlayerPoseCollision(item,{...item,...point},others,item.id).blocked);
      if(!start)return reject('busy');
      const {id,x,z,rotation}=item;
      riders.push({playerId:id,slot,from:{x,z,rotation},inputs:[],...(mode==='solo'&&start!==SLED_COURSE.start?{start}:{})});
    }
    const race:RecordedSledRace={startedAt:now,mode,riders,courseRevision:SLED_COURSE_REVISION,...(ghost?{ghost}:{})};
    this.sledChallengeRun=ghost&&challengeOwnerId?{token:ghost.token,ownerId:challengeOwnerId,challengerId:player.id,startedAt:now}:undefined;
    this.sledRace=race;this.sledEnd=this.sledFinishDeadline(race);this.sledLobby=emptySledLobby;
    this.checkpointSled();this.sendSledLobby(now);
    this.broadcastSled({type:'sled-race',race,serverNow:now},true);
    return this.scheduleRoomAlarm();
  }
  private steerSledRide(socket:SeaSocket,guestId:string,value:Record<string,unknown>,now:number) {
    const {direction,controlId,sequence,startedAt}=value;
    if(direction!==-1&&direction!==0&&direction!==1)return;
    const fields=Object.keys(value).length;
    if(fields===2)return this.recordSledSteer(guestId,direction,now);
    const race=this.sledRace;
    if(fields!==5||!race||race.startedAt!==startedAt||!race.riders.some(rider=>rider.playerId===guestId))return;
    if(!isRoomId(controlId)||typeof sequence!=='number'||!Number.isInteger(sequence)||sequence<1||sequence>512)return;
    const alarm=this.recordSledSteer(guestId,direction,now);
    // Echo even an unchanged direction so a provisional release cannot linger.
    sendSocketEvent(socket,{type:'sled-race',race,serverNow:now,steerAck:{controlId,sequence}});
    return alarm;
  }
  private recordSledSteer(guestId:string,direction:SledDirection,now:number) {
    const race=this.sledRace,rider=race?.riders.find(item=>item.playerId===guestId);
    if(!race||!rider)return;
    const previous=rider.inputs.at(-1);
    if(direction===(previous?.direction??0))return;
    // Keep at most one accepted direction per short slice of the bounded race.
    const at=Math.max(SLED_RACE.goMs,Math.ceil((now-race.startedAt)/SLED_INPUT_STEP_MS)*SLED_INPUT_STEP_MS);
    if(at>=SLED_RACE.maxMs||sampleSledRace(race,at).find(item=>item.playerId===guestId)?.finishMs!=null)return;
    if(previous?.at===at)rider.inputs.pop();
    if(direction!==(rider.inputs.at(-1)?.direction??0))rider.inputs.push({at,direction});
    this.sledEnd=this.sledFinishDeadline(race);
    this.checkpointSled();this.broadcastSled({type:'sled-race',race,serverNow:now},race.courseRevision===SLED_COURSE_REVISION);
    return this.scheduleRoomAlarm();
  }
  private settleSledActivity(now:number) {
    let checkpointChanged=false;
    if(this.sledLobby.expiresAt!==null&&now>=this.sledLobby.expiresAt){
      this.sledLobby=emptySledLobby;checkpointChanged=true;this.sendSledLobby(now);
    }
    if(this.sledResult&&now>=this.sledResult.serverNow+SLED_REMATCH_MS){this.sledResult=undefined;checkpointChanged=true;}
    const race=this.sledRace;
    if(!race||now<this.sledEnd){if(checkpointChanged)this.checkpointSled();return;}
    const results=sampleSledRace(race,this.sledEnd-race.startedAt).flatMap(sample=>{
      const rider=this.getProfile(sample.playerId);
      if(!rider)return [];
      const player:SeaPlayer={...profile(rider),x:sample.x,z:sample.z,rotation:sample.rotation,moving:false};
      return [{playerId:rider.id,timeMs:sample.finishMs===null?null:Math.round(sample.finishMs-SLED_RACE.goMs),player}];
    }).sort((a,b)=>(a.timeMs??Infinity)-(b.timeMs??Infinity));
    const result:SledResult={type:'sled-result',startedAt:race.startedAt,mode:race.mode,results,serverNow:now,...(race.ghost?{ghost:{token:race.ghost.token,timeMs:race.ghost.record.timeMs,deltaMs:results[0]?.timeMs==null?null:results[0].timeMs-race.ghost.record.timeMs}}:{})};
    const affected=new Set<string>();
    this.ctx.storage.transactionSync(()=>{
      const records=this.sledRecords.save(race);
      const run=this.sledChallengeRun,challenger=run?this.getProfile(run.challengerId):undefined;
      if(run&&challenger&&this.getProfile(run.ownerId)&&this.canonicalId(run.ownerId)===run.ownerId&&this.canonicalId(run.challengerId)===run.challengerId){
        this.sledRecords.complete(run,race,challenger.nickname,now,affected);
      }else this.sledRecords.pruneInbox(now,affected);
      for(const row of result.results)Object.assign(row,records.get(row.playerId));
      for(const {player} of results)this.saveRestingPose(player,now);
      this.checkpointSled({lobby:this.sledLobby,result});
    });
    this.sledRace=undefined;this.sledChallengeRun=undefined;this.sledEnd=Infinity;this.sledResult=result;
    for(const socket of this.ctx.getWebSockets()){
      const data=attachment(socket),player=results.find(entry=>entry.playerId===data?.player.id)?.player;
      if(data&&player){try{socket.serializeAttachment({...data,player,lastPoseAt:now,lastSavedAt:now});}catch{}}
    }
    this.broadcast(result);
    this.notifySledInboxes(affected);
    for(const row of result.results){
      if(row.bestTimeMs!==undefined){
        this.notifyGuest(row.playerId,{type:'sled-record',best:this.sledRecords.best(row.playerId)});
        this.wardrobe.refresh(row.playerId);
      }
    }
    void this.scheduleRoomAlarm();
  }
  private notifySledInboxes(owners:Set<string>){
    for(const id of owners)this.notifyGuest(id,{type:'sled-inbox',inbox:this.sledRecords.inbox(id)});
  }
  private expireSledInbox(now:number){
    if(this.sledRecords.nextInboxExpiry()>now)return;
    const affected=new Set<string>();
    // Expiry is maintenance, so an expected subsequent action rejection must
    // not roll back removal, unread revisions or their private notifications.
    this.ctx.storage.transactionSync(()=>this.sledRecords.pruneInbox(now,affected));
    this.notifySledInboxes(affected);
    void this.scheduleRoomAlarm();
  }
  private async sledAction(request:Request,id:string):Promise<Response> {
    let now=Date.now();this.settleSledActivity(now);this.expireSledInbox(now);
    if(request.method==='GET'){
      return seaJson({best:this.sledRecords.best(id),inbox:this.sledRecords.inbox(id)});
    }
    if(request.method!=='POST')throw new SeaError(405,'method_not_allowed');
    const body=await readSeaJson(request);
    id=this.canonicalId(id);
    const actionNow=Date.now();if(actionNow!==now)this.expireSledInbox(actionNow);now=actionNow;
    if(body.action==='create-challenge'&&Object.keys(body).length===1){
      this.assertWritable(id);
      return seaJson({challenge:this.ctx.storage.transactionSync(()=>this.sledRecords.create(id,now))});
    }
    if(body.action==='open-challenge'&&Object.keys(body).length===2&&isSledChallengeToken(body.token))return seaJson({challenge:this.sledRecords.open(id,body.token,now)});
    if(body.action==='ack-results'&&Object.keys(body).length===2){
      this.assertWritable(id);const affected=new Set<string>();
      const inbox=this.ctx.storage.transactionSync(()=>this.sledRecords.acknowledge(id,body.receipts,affected));
      this.notifySledInboxes(affected);return seaJson({inbox});
    }
    if(body.action==='counter-challenge'&&Object.keys(body).length===3){
      this.assertWritable(id);
      const value=this.ctx.storage.transactionSync(()=>({challenge:this.sledRecords.counter(id,body.receiptId,body.version,now),inbox:this.sledRecords.inbox(id)}));
      return seaJson(value);
    }
    throw new SeaError(400,'invalid_sled_action');
  }
  private createMeetInvite(socket:SeaSocket,player:SeaPlayer,value:Record<string,unknown>,now:number) {
    if(!isRoomId(value.requestId)||Object.keys(value).some(key=>key!=='type'&&key!=='requestId')){
      sendSocketEvent(socket,{type:'meet-error',reason:'invalid'});return;
    }
    const requestId=value.requestId.toLowerCase();
    const reject=(reason:string)=>sendSocketEvent(socket,{type:'meet-error',requestId,reason});
    const respond=(token:string,expiresAt:number)=>sendSocketEvent(socket,{type:'meet-created',requestId,token,expiresAt});
    const old=this.rows<MeetInviteRow>('SELECT * FROM sea_meet_invites WHERE requestId = ? AND (ownerId = ? OR ownerId IN (SELECT id FROM sea_identity_aliases WHERE ownerId = ?)) ORDER BY createdAt DESC LIMIT 1',requestId,player.id,player.id)[0];
    if(old)return old.expiresAt>now?respond(old.token,old.expiresAt):reject('expired');
    const owned=this.rows<{createdAt:number}>('SELECT createdAt FROM sea_meet_invites WHERE expiresAt > ? AND (ownerId = ? OR ownerId IN (SELECT id FROM sea_identity_aliases WHERE ownerId = ?))',now,player.id,player.id);
    if(owned.length>=MEET_GUEST_LINKS||owned.some(link=>now-link.createdAt<MEET_CREATE_INTERVAL_MS))return reject('rate');
    this.ctx.storage.sql.exec('DELETE FROM sea_meet_invites WHERE expiresAt <= ?',now-MEET_INVITE_TTL_MS);
    if(this.rows<{n:number}>('SELECT COUNT(*) AS n FROM sea_meet_invites')[0].n>=MEET_ROOM_LINKS){
      const expired=this.rows<{token:string}>('SELECT token FROM sea_meet_invites WHERE expiresAt <= ? ORDER BY expiresAt LIMIT 1',now)[0];
      if(!expired)return reject('rate');
      this.ctx.storage.sql.exec('DELETE FROM sea_meet_invites WHERE token = ?',expired.token);
    }
    const {x,z}=playerPosePosition(player),token=crypto.randomUUID(),expiresAt=now+MEET_INVITE_TTL_MS;
    this.ctx.storage.sql.exec('INSERT INTO sea_meet_invites(token,requestId,ownerId,createdAt,expiresAt,x,z) VALUES (?,?,?,?,?,?,?)',token,requestId,player.id,now,expiresAt,x,z);
    respond(token,expiresAt);
  }
  private arriveAtMeetInvite(socket:SeaSocket,profileData:SeaProfile,value:Record<string,unknown>,now:number) {
    const reject=(reason:string)=>sendSocketEvent(socket,{type:'meet-error',reason});
    if(!isMeetInviteToken(value.token)||Object.keys(value).some(key=>key!=='type'&&key!=='token'))return reject('invalid');
    const link=this.rows<MeetInviteRow>('SELECT * FROM sea_meet_invites WHERE token = ?',value.token)[0];
    if(!link)return reject('invalid');
    if(link.expiresAt<=now)return reject('expired');
    const arrivals=JSON.parse(link.arrivals) as string[];
    if(arrivals.some(id=>this.canonicalId(id)===profileData.id))return reject('used');
    if(this.canonicalId(link.ownerId)===profileData.id||arrivals.length>=SEA_LIMITS.connections)return reject('unavailable');
    const others=this.players().filter(player=>player.id!==profileData.id).map(playerPosePosition);
    const animals=CREATURE_IDS.map(id=>({...this.creaturePoint(id,now/1000),radius:.30,physical:true}));
    const arrival=findMeetArrival(link,[...others,...animals,...this.reservedSledLanding(profileData.id)]);
    if(!arrival)return reject('unavailable');
    const player:SeaPlayer={...profile(profileData),...arrival,moving:false};
    this.ctx.storage.transactionSync(()=>{
      this.ctx.storage.sql.exec('UPDATE sea_meet_invites SET arrivals = ? WHERE token = ?',JSON.stringify([...arrivals,player.id]),link.token);
      this.saveRestingPose(player,now);
    });
    this.cancelMining(this.miningRow(player.id));
    this.broadcastArrival(player,'meet',now);
  }
  private broadcastArrival(player:SeaPlayer,zone:unknown,now:number,benchId?:string) {
    if(!isNearSledStart(player))void this.withdrawSledReady(player.id,now);
    for(const peer of this.ctx.getWebSockets()){
      const other=attachment(peer);
      if(other?.player.id===player.id){try{peer.serializeAttachment({...other,player,lastPoseAt:now,lastSavedAt:now,lastTravelAt:now});}catch{}}
    }
    this.broadcast({type:'travel',zone,player,...(benchId?{benchId}:{})});
  }
  private players(exclude?: SeaSocket): SeaPlayer[] {
    const latest = new Map<string, SocketAttachment>();
    for (const socket of this.ctx.getWebSockets()) {
      if (socket === exclude) continue;
      const data = attachment(socket);
      if (data && !this.hasAlias(data.player.id) && !this.policyUntil(data.player.id) && (!latest.has(data.player.id) || latest.get(data.player.id)!.lastPoseAt <= data.lastPoseAt)) latest.set(data.player.id, data);
    }
    return [...latest.values()].map(value => {
      const action=value.player.action;
      if(action==='mine') {
        const active=this.activeMining(this.miningRow(value.player.id));
        if(active&&active.actionId===value.player.actionId&&isNearMiningSite(value.player))return {...value.player,moving:false,actionProgress:miningProgress(active,Date.now())};
        const {action,actionProgress,actionId,...rest}=value.player;return rest;
      }
      if (action !== 'jump' && action !== 'emote') return value.player;
      const duration=action==='jump'?JUMP_DURATION:emoteById(value.player.emote)?.duration;
      const progress = duration ? (value.player.actionProgress ?? 0) + Math.max(0,Date.now()-value.lastPoseAt)/(duration*1000) : 1;
      if (progress < 1) return {...value.player,actionProgress:progress};
      const {action:_action,actionProgress:_progress,actionId:_actionId,seatId:_seat,seatLeaving:_leaving,emote:_emote,...rest} = value.player;
      return rest;
    });
  }
  private broadcast(event: unknown, except?: SeaSocket) {
    const update=event as {type?:string;players?:SeaPlayer[]};
    if(update.type==='players'||update.type==='pose'||update.type==='travel')this.recomputeCreatures(Date.now()/1000,update.players);
    const message = JSON.stringify(event);
    for (const socket of this.ctx.getWebSockets()) if (socket !== except) { try { socket.send(message); } catch { /* A disconnected socket is removed by its close callback. */ } }
  }
  private creaturePoint(id:BeachLifeId,now:number) {
    const state=id==='dog'||id==='crab'?this.creatureMotions[id]:undefined;
    return beachLifePosition(id,now,this.beachActions.get(id),{isStandable,...(state?{pathTime:creatureClock(state,now)}:{})});
  }
  private recomputeCreatures(now:number,roster=this.players()) {
    const guests=roster.map(playerPosePosition),previousClocks={...this.creatureMotions};
    const ballEvent=this.beachActions.get('volleyball'),ballEnd=beachLifePosition('volleyball',now+3,ballEvent,{isStandable});
    const ballAt=ballEvent?(time:number)=>beachBallRollPosition(time,ballEvent,ballEnd):()=>ballEnd;
    let changed=false;
    for(const id of CREATURE_IDS) {
      const event=this.beachActions.get(id),holdUntil=event?event.at+(id==='dog'?3.2:2.5):now;
      const previous=previousClocks[id],other=id==='dog'?'crab':'dog';
      const obstacles=[
        {radius:.33,positionAt:ballAt},
        {radius:.30,positionAt:(time:number)=>creaturePosition(other,creatureClock(previousClocks[other],time))},
      ];
      const next=planCreatureMotion(id,previous,now,guests,holdUntil,obstacles);
      if(next!==previous){this.creatureMotions[id]=next;changed=true;}
    }
    if(changed){this.checkpointBeachActions(now);this.broadcast({type:'creature-motion',creatures:this.creatureMotions});}
  }
  private recentBeachActions(now:number) {
    // One event per prop; the ball retains its settled endpoint across room sleep.
    for (const [id,event] of this.beachActions) if (id!=='volleyball'&&now-event.at>=(id==='sandcastle'?45:6)) this.beachActions.delete(id);
    return [...this.beachActions.values()];
  }
  private restoreBeachActions(now:number) {
    for (const socket of this.ctx.getWebSockets()) {
      const data=attachment(socket);
      for(const id of CREATURE_IDS){
        const clock=readCreatureMotion(data?.creatures?.[id],this.creatureMotions[id]?.revision??-1);
        if(clock)this.creatureMotions[id]=clock;
      }
      if(Array.isArray(data?.castleReceipts)&&data.castleReceipts.length<=3)for(const receipt of data.castleReceipts){
        if(receipt&&isRoomId(receipt.id)&&Number.isFinite(receipt.at)&&receipt.at<=now&&now-receipt.at<135)this.castleReceipts.set(receipt.id.toLowerCase(),receipt.at);
      }
      const effects=data?.effects;
      if (!Array.isArray(effects) || effects.length>BEACH_LIFE_ANCHORS.length) continue;
      for (const value of effects) {
        const event=publicBeachCheckpoint(value,now);
        if (!event) continue;
        const previous=this.beachActions.get(event.id);
        if (!previous || event.at>previous.at || (event.at===previous.at&&event.actionId>previous.actionId)) this.beachActions.set(event.id,event);
        if (now-event.at<12) this.seenBeachActions.set(event.actionId,event.at*1000);
      }
    }
  }
  private checkpointBeachActions(now:number) {
    const effects=this.recentBeachActions(now);
    if(!this.beachActions.has('sandcastle'))this.castleReceipts.clear();
    const castleReceipts=[...this.castleReceipts].map(([id,at])=>({id,at}));
    for (const socket of this.ctx.getWebSockets()) {
      const data=attachment(socket);
      if (data) {try {socket.serializeAttachment({...data,effects,creatures:this.creatureMotions,castleReceipts});} catch { /* A closing peer need not retain a checkpoint. */ }}
    }
  }
  private refreshProfile(value: SeaProfile) {
    for (const socket of this.ctx.getWebSockets()) {
      const data = attachment(socket);
      if (data?.player.id === value.id) socket.serializeAttachment({ ...data, player: { ...data.player, ...value } });
    }
    this.broadcast({ type: 'players', players: this.players() });
  }
  async fetch(request: Request): Promise<Response> {
    try {
      const path = new URL(request.url).pathname;
      if(path==='/operator/summary'||path==='/operator/action'){
        const operatorId=request.headers.get('x-sea-operator-id');
        if(!publicId(operatorId))return seaFailure(401,'operator_required');
        if(path==='/operator/summary'&&request.method==='GET')return this.operatorSummary();
        if(path==='/operator/action'&&request.method==='POST')return await this.operatorAction(request,operatorId);
        return seaFailure(405,'method_not_allowed');
      }
      const principalId = request.headers.get('x-sea-guest-id');
      if (!principalId || !/^[a-f0-9]{64}$/.test(principalId)) return seaFailure(401, 'session_required');
      let id=this.canonicalId(principalId);
      if (path === '/session' && request.method === 'POST') {
        const body = await readSeaJson(request);
        id=this.canonicalId(principalId);
        const me = this.ctx.storage.transactionSync(() => {
          const old = this.getProfile(id);
          if(!old&&this.policyUntil('room'))throw new SeaError(403,'room_locked');
          if(this.policyUntil(id)){
            if(!old||(body.profileIfNew!==true&&['nickname','gender','color','badge'].some(key=>Object.hasOwn(body,key))))throw new SeaError(403,'temporarily_restricted');
            return profile(old);
          }
          // Cached browser appearance seeds a first visit without editing a
          // profile that another device has already accepted for this room.
          if(old&&body.profileIfNew===true)return profile(old);
          if (!old && this.rows<{ n: number }>('SELECT COUNT(*) AS n FROM sea_profiles')[0].n >= SEA_LIMITS.profiles) throw new SeaError(409, 'room_full');
          const value: SeaProfile = { id, nickname: nickname(body.nickname, old?.nickname ?? `여행자${id.slice(0, 4)}`), gender: seaGender(body.gender, old?.gender), color: seaColor(body.color, old?.color), badge:seaBadge(body.badge,id,old?.badge) };
          this.ctx.storage.sql.exec('INSERT INTO sea_profiles (id,nickname,gender,color,badge,nextNumber,createdAt) VALUES (?,?,?,?,?,1,?) ON CONFLICT(id) DO UPDATE SET nickname=excluded.nickname, gender=excluded.gender, color=excluded.color, badge=excluded.badge', id, value.nickname, value.gender, value.color, value.badge, Date.now());
          return value;
        });
        this.refreshProfile(me);
        const boats = this.boats();
        return seaJson({ me, boats: boats.map(publicBoat), mine: boats.filter(boat => boat.ownerId === id), mining:this.miningState(this.currentMining(id)),skipping:this.skippingState(id),wardrobeState:this.wardrobe.state(id) });
      }
      // Recovery authenticates the browser credential and its one-use backup;
      // it must not require an extra profile slot in the saved room first.
      if(path==='/recovery'&&request.method==='POST')return await this.recover(request,principalId);
      const me = this.getProfile(id);
      if (!me) return seaFailure(401, 'session_required');
      if(path==='/moderation-state'&&request.method==='GET'){
        const restrictedUntil=this.policyUntil(id),lockedUntil=this.policyUntil('room');
        return seaJson({canJoin:!restrictedUntil&&!lockedUntil,restrictedUntil,lockedUntil});
      }
      if(path==='/reports'&&request.method==='POST')return await this.prepareReport(request,principalId);
      if(path==='/skipping')return await this.skippingAction(request,id);
      if(path==='/sled')return await this.sledAction(request,id);
      if(path==='/evening')return await this.evening.handle(request,principalId);
      if(path==='/wardrobe'||path==='/wardrobe/equip')return await this.wardrobe.handle(request,id);
      if(path==='/connection'&&request.method==='GET'){
        const connections=this.ctx.getWebSockets().length;
        return seaJson({available:connections<SEA_LIMITS.connections,connections,limit:SEA_LIMITS.connections});
      }
      if (path === '/socket' && request.method === 'GET') {
        this.assertWritable(id);
        if(this.policyUntil('room'))throw new SeaError(403,'room_locked');
        if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return seaFailure(426, 'websocket_required');
        if (this.ctx.getWebSockets().length >= SEA_LIMITS.connections) return seaFailure(409, 'room_full');
        const Pair = (globalThis as unknown as { WebSocketPair: new () => { 0: SeaSocket; 1: SeaSocket } }).WebSocketPair;
        const pair = new Pair();
        const now = Date.now();
        this.settleSledActivity(now);
        const mining=this.miningState(this.currentMining(id,now));
        const players = this.players();
        const existing = players.find(player => player.id === id);
        const lastTravelAt=Math.max(-Infinity,...this.ctx.getWebSockets().map(attachment).filter(peer=>peer?.player.id===id).map(peer=>peer?.lastTravelAt??-Infinity));
        const creatureOccupied=(point:{x:number;z:number})=>creatureMoveBlocked(point,point,this.creatureMotions,now/1000);
        const spawn=()=>freshSpawn(players,creatureOccupied);
        let pose = existing ? seaPose({...existing}) : this.savedPose(id,players) ?? spawn();
        if(pose&&!existing&&creatureOccupied(playerPosePosition(pose)))pose=spawn();
        if (!pose) return seaFailure(409, 'room_full');
        this.recomputeCreatures(now/1000,[...players.filter(player=>player.id!==id),{...profile(me),...pose}]);
        this.ctx.acceptWebSocket(pair[1]);
        pair[1].serializeAttachment({ player: { ...profile(me), ...pose }, lastPoseAt: now, windowAt: now, messages: 0,...(Number.isFinite(lastTravelAt)?{lastTravelAt}:{}), effects:this.recentBeachActions(now/1000),castleReceipts:[...this.castleReceipts].map(([id,at])=>({id,at})) } satisfies SocketAttachment);
        this.checkpointBeachActions(now/1000);
        const sledResult=this.sledResult&&now<this.sledResult.serverNow+SLED_RESULT_MS&&this.sledResult.results.some(result=>result.playerId===id)?this.sledResult:null;
        const legacySledRace=this.sledRace?.courseRevision===SLED_COURSE_REVISION?null:this.sledRace??null;
        // Saved boats keep their owner's chosen pattern even while that guest
        // is offline. Expose only equipment for already-public owner IDs.
        const wardrobeOwners=new Set([...this.players().map(player=>player.id),...this.boats().map(boat=>boat.ownerId)]);
        const wardrobe=Object.fromEntries([...wardrobeOwners].map(ownerId=>[ownerId,this.wardrobe.appearance(ownerId)]));
        pair[1].send(JSON.stringify({ type: 'snapshot', serverNow:now, sledLobby:emptySledLobby, sledRace:legacySledRace, sledResult, creatures:this.creatureMotions, players: this.players(), boats: this.boats().map(publicBoat), effects:this.recentBeachActions(now/1000), mining,skipping:this.skippingState(id,now),skippingEffects:this.skippingEffects(now),wardrobe }));
        sendSocketEvent(pair[1],this.blockVerification(now));
        this.broadcast({ type: 'players', players: this.players() }, pair[1]);
        this.broadcast({type:'wardrobe',guestId:id,equipped:this.wardrobe.appearance(id)},pair[1]);
        return new Response(null, { status: 101, webSocket: pair[0], headers: SEA_HEADERS } as ResponseInit);
      }
      if (path === '/mining' && request.method === 'POST') {
        this.assertWritable(id);
        const body=await readSeaJson(request);
        id=this.canonicalId(principalId);
        if((body.action!=='start'&&body.action!=='finish'&&body.action!=='cancel')||!isRoomId(body.actionId)||Object.keys(body).some(key=>key!=='action'&&key!=='actionId'&&key!=='collectCoin')||(body.collectCoin!==undefined&&(body.action!=='start'||body.collectCoin!==true)))throw new SeaError(400,'invalid_mining_action');
        const actionId=body.actionId.toLowerCase(),now=Date.now();
        let completedActionId:string|undefined;
        const mining=this.ctx.storage.transactionSync(()=>{
          this.assertWritable(id);
          let row=this.miningRow(id),active=this.activeMining(row);
          if(body.action==='cancel') {
            if(active&&active.actionId!==actionId)throw new SeaError(409,'mining_action_mismatch');
            return this.miningState(this.cancelMining(row));
          }
          if(body.action==='start') {
            if((row.available===1&&body.collectCoin!==true)||row.lastActionId===actionId||this.rows('SELECT id FROM sea_coin_ledger WHERE id = ?',id+':mine:'+actionId).length)return this.miningState(row);
            if(body.collectCoin===true&&this.coinWallet(id).balance>=SKIPPING_COIN_CAP)throw new SeaError(409,'skipping_coin_capacity');
            if(active) {
              if(active.actionId===actionId)return this.miningState(row);
              throw new SeaError(409,'mining_action_mismatch');
            }
          } else if(!active) {
            // This terminal nonce is an idempotent receipt, including after its
            // one charge was spent. It can never restore the spent balance.
            if(row.lastActionId===actionId&&row.lastResult==='finished')return this.miningState(row);
            throw new SeaError(409,'mining_action_mismatch');
          } else if(active.actionId!==actionId)throw new SeaError(409,'mining_action_mismatch');
          const live=this.liveGuest(id,now);
          if(!live)throw new SeaError(409,'mining_live_required');
          const bodyPosition=playerPosePosition(live.player);
          if(!isNearMiningSite(bodyPosition)||!isStandable(bodyPosition.x,bodyPosition.z))throw new SeaError(409,'mining_site_required');
          if(body.action==='start') {
            if(live.player.action==='sit'||live.player.action==='jump')throw new SeaError(409,'mining_pose_required');
            row={...row,activeActionId:actionId,startedAt:now,endsAt:now+MINING_DURATION_MS};
          } else {
            if(now<active!.endsAt)throw new SeaError(409,'mining_not_ready');
            if(live.player.action!=='mine'||live.player.actionId!==actionId||live.player.moving||live.player.running)throw new SeaError(409,'mining_pose_required');
            row={...row,available:1,activeActionId:'',startedAt:0,endsAt:0,lastActionId:actionId,lastResult:'finished'};
            this.creditMiningCoin(id,actionId,now);
            completedActionId=actionId;
          }
          this.saveMining(row);return this.miningState(row);
        });
        if(!mining.active)this.clearMiningPose(id);
        this.notifyMining(id,mining,completedActionId);
        if(body.action==='finish')this.notifySkipping(id);return seaJson({mining});
      }
      if (path === '/boats' && request.method === 'POST') {
        const body = await readSeaJson(request);
        id=this.canonicalId(principalId);
        if(isBoatReplyAction(body.action)){
          if(body.action==='reply-create'||body.action==='reply-send'||(body.action==='reply-open'&&Object.hasOwn(body,'token')))this.assertWritable(id);
          return seaJson(this.boatReplies.handle(id,body));
        }
        this.assertWritable(id);
        const text = letterText(body.text);
        const rawLaunchId = body.launchId;
        if (rawLaunchId !== undefined && !isRoomId(rawLaunchId)) throw new SeaError(400, 'invalid_boat_launch_id');
        const launchId = rawLaunchId?.toLowerCase();
        if(body.useMiningGlow!==undefined&&typeof body.useMiningGlow!=='boolean')throw new SeaError(400,'invalid_mining_glow');
        const useMiningGlow = body.useMiningGlow === true;
        const { boat, created } = this.ctx.storage.transactionSync(() => {
          this.assertWritable(id);
          if (launchId) {
            const receipt = this.rows<{boatId:string}>('SELECT boatId FROM sea_boat_launch_receipts WHERE ownerId = ? AND launchId = ?', id, launchId)[0];
            if (receipt) {
              const saved = this.rows<OwnBoat>('SELECT * FROM sea_boats WHERE id = ? AND ownerId = ?', receipt.boatId, id)[0];
              if (!saved) throw new SeaError(410, 'boat_launch_deleted');
              const hasGlow = saved.effect === MINING_BOAT_EFFECT;
              if (saved.text !== text || seaColor(body.color, saved.color) !== saved.color || hasGlow !== useMiningGlow) {
                throw new SeaError(409, 'boat_launch_mismatch');
              }
              return { boat: { ...publicBoat(saved), text: saved.text }, created: false };
            }
          }
          const { color: profileColor, nextNumber: number } = this.getProfile(id)!;
          const color = seaColor(body.color, profileColor);
          const ownCount = this.rows<{ n: number }>('SELECT COUNT(*) AS n FROM sea_boats WHERE ownerId = ?', id)[0].n;
          const roomCount = this.rows<{ n: number }>('SELECT COUNT(*) AS n FROM sea_boats')[0].n;
          if (ownCount >= SEA_LIMITS.guestBoats || roomCount >= SEA_LIMITS.roomBoats) throw new SeaError(409, 'boat_limit');
          const mining=this.miningRow(id);
          if(useMiningGlow&&mining.available!==1)throw new SeaError(409,'mining_reward_unavailable');
          const value: OwnBoat = { id: crypto.randomUUID(), ownerId: id, number, color, createdAt: Date.now(), text,...(useMiningGlow?{effect:MINING_BOAT_EFFECT}:{}) };
          if(value.effect)this.ctx.storage.sql.exec('INSERT INTO sea_boats (id,ownerId,number,color,createdAt,text,effect) VALUES (?,?,?,?,?,?,?)', value.id, id, number, color, value.createdAt, text,value.effect);
          else this.ctx.storage.sql.exec('INSERT INTO sea_boats (id,ownerId,number,color,createdAt,text) VALUES (?,?,?,?,?,?)', value.id, id, number, color, value.createdAt, text);
          if (launchId) this.ctx.storage.sql.exec('INSERT INTO sea_boat_launch_receipts (ownerId,launchId,boatId) VALUES (?,?,?)', id, launchId, value.id);
          this.ctx.storage.sql.exec('UPDATE sea_profiles SET nextNumber = nextNumber + 1 WHERE id = ?', id);
          if(value.effect)this.saveMining({...mining,available:0});
          return { boat: value, created: true };
        });
        this.wardrobe.refresh(id);
        if (created) this.broadcast({ type: 'boat-upsert', boat: publicBoat(boat), animate: true });
        const mining=this.miningState(this.miningRow(id));
        if(created&&boat.effect)this.notifyMining(id,mining);
        return seaJson({ boat,mining }, created ? 201 : 200);
      }
      const boatId = path.match(/^\/boats\/([a-f0-9-]+)$/)?.[1];
      if (boatId && isRoomId(boatId) && (request.method === 'GET' || request.method === 'DELETE')) {
        const boat = this.rows<OwnBoat>('SELECT * FROM sea_boats WHERE id = ? AND ownerId = ?', boatId, id)[0];
        if (!boat) return seaFailure(404, 'boat_not_found');
        if (request.method === 'GET') return seaJson({ boat:{...publicBoat(boat),text:boat.text} });
        this.ctx.storage.transactionSync(()=>{
          this.boatReplies.remove(boatId);
          this.ctx.storage.sql.exec('DELETE FROM sea_boats WHERE id = ? AND ownerId = ?', boatId, id);
        });
        this.broadcast({ type: 'boat-remove', id: boatId });
        return new Response(null, { status: 204, headers: SEA_HEADERS });
      }
      return seaFailure(404, 'not_found');
    } catch (error) { return error instanceof SeaError ? seaFailure(error.status, error.message) : seaFailure(503, 'temporarily_unavailable'); }
  }
  webSocketMessage(socket: SeaSocket, message: string | ArrayBuffer) {
    const now = Date.now();
    this.settleSledActivity(now);
    const data = attachment(socket);
    if (!data) { socket.close(1008, 'session_required'); return; }
    try{if(this.policyUntil(this.canonicalId(data.player.id))){socket.close(4003,'temporarily_restricted');return;}}catch{socket.close(1008,'session_changed');return;}
    if(this.hasAlias(data.player.id)){socket.close(1008,'session_changed');return;}
    if (typeof message !== 'string' || new TextEncoder().encode(message).length > SEA_LIMITS.socketBytes) { socket.close(1009, 'message_too_large'); return; }
    if (now - data.windowAt >= 1000) { data.windowAt = now; data.messages = 0; }
    if (++data.messages > 30) { socket.close(1008, 'rate_limit'); return; }
    socket.serializeAttachment(data);
    let value: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(message);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
      value = parsed as Record<string, unknown>;
    } catch { return; }
    if (value.type === 'ping') { try { socket.send('{"type":"pong"}'); } catch {} return; }
    if(value.type==='sled-course'){
      if(Object.keys(value).length!==2||value.revision!==SLED_COURSE_REVISION||data.sledCourseRevision===SLED_COURSE_REVISION)return;
      socket.serializeAttachment({...data,sledCourseRevision:SLED_COURSE_REVISION});
      sendSocketEvent(socket,{type:'sled-lobby',...this.sledLobby,serverNow:now});
      if(this.sledRace?.courseRevision===SLED_COURSE_REVISION)sendSocketEvent(socket,{type:'sled-race',race:this.sledRace,serverNow:now});
      return;
    }
    if(value.type==='sled-rematch')return this.requestSledRematch(socket,data,value,now);
    if(value.type==='sled-challenge')return this.requestSledChallenge(socket,data,value,now);
    if(value.type==='sled-start'||value.type==='sled-ready')return this.startSledRide(socket,data,value,now);
    if(value.type==='sled-unready'){
      if(Object.keys(value).length===1&&data.sledCourseRevision===SLED_COURSE_REVISION)return this.withdrawSledReady(data.player.id,now);
      return;
    }
    if(value.type==='sled-steer'){
      if(this.sledRace?.courseRevision!==SLED_COURSE_REVISION||data.sledCourseRevision===SLED_COURSE_REVISION)return this.steerSledRide(socket,data.player.id,value,now);
      return;
    }
    if(this.isSledRider(data.player.id)){
      if(value.type==='travel')return sendSocketEvent(socket,{type:'travel-blocked',reason:'unavailable'});
      if(value.type==='meet-arrive'||value.type==='meet-create')return sendSocketEvent(socket,{type:'meet-error',requestId:value.requestId,reason:'unavailable'});
      if(value.type!=='quick-chat')return;
    }
    if(value.type==='block-verify')return this.verifyBlock(socket,data.player,value,now);
    if(value.type==='meet-create')return this.createMeetInvite(socket,data.player,value,now);
    if(value.type==='meet-arrive')return this.arriveAtMeetInvite(socket,data.player,value,now);
    if(value.type==='travel') {
      if(Object.keys(value).some(key=>key!=='type'&&key!=='zone'))return;
      if(value.zone==='sled'&&data.sledCourseRevision!==SLED_COURSE_REVISION)return sendSocketEvent(socket,{type:'travel-blocked',reason:'update'});
      const all=this.players(),peers=this.ctx.getWebSockets().map(attachment).filter(peer=>peer?.player.id===data.player.id);
      const last=Math.max(-Infinity,...peers.map(peer=>peer?.lastTravelAt??-Infinity));
      if(now-last<500){try{socket.send(JSON.stringify({type:'travel-blocked',reason:'wait'}));}catch{}return;}
      const others=all.filter(player=>player.id!==data.player.id).map(player=>({...player,...playerPosePosition(player)}));
      const animals=CREATURE_IDS.map(id=>({...this.creaturePoint(id,now/1000),radius:.30,physical:true}));
      const arrival=findHarborArrival(value.zone,[...others,...animals,...this.reservedSledLanding(data.player.id)],all.find(player=>player.id===data.player.id)??data.player);
      if(!arrival){try{socket.send(JSON.stringify({type:'travel-blocked',reason:'unavailable'}));}catch{}return;}
      const {benchId,...point}=arrival;
      this.cancelMining(this.miningRow(data.player.id));
      const player:SeaPlayer={...profile(data.player),...point,moving:false};
      this.saveRestingPose(player,now);
      this.broadcastArrival(player,value.zone,now,benchId);return;
    }
    if (value.type === 'quick-chat') {
      const phrase=phraseById(value.phraseId);
      if (!phrase || Object.keys(value).some(key=>key!=='type'&&key!=='phraseId')) return;
      const peers=this.ctx.getWebSockets().map(attachment).filter((peer):peer is SocketAttachment=>peer?.player.id===data.player.id);
      const last=Math.max(this.lastQuickChatAt.get(data.player.id)??-Infinity,data.lastChatAt??-Infinity,...peers.map(peer=>peer.lastChatAt??-Infinity));
      if (now-last<1000) return;
      this.lastQuickChatAt.set(data.player.id,now);
      for (const peer of this.ctx.getWebSockets()) {
        const other=attachment(peer);
        if (other?.player.id===data.player.id) {try {peer.serializeAttachment({...other,lastChatAt:now});} catch { /* A closing duplicate cannot block the greeting. */ }}
      }
      this.broadcast({type:'quick-chat',playerId:data.player.id,phraseId:phrase.id,at:now/1000});
      return;
    }
    if (value.type === 'beach-life') {
      const definition=BEACH_LIFE_ANCHORS.find(item=>item.id===value.id);
      if (!definition || !isRoomId(value.actionId) || Object.keys(value).some(key=>!['type','id','actionId','rotation'].includes(key))) return;
      if (value.rotation!==undefined&&(typeof value.rotation!=='number'||!Number.isFinite(value.rotation))) return;
      const actionId=value.actionId.toLowerCase();
      for (const [id,at] of this.seenBeachActions) if (now-at>=12000) this.seenBeachActions.delete(id);
      if (this.seenBeachActions.has(actionId)) return;
      this.recentBeachActions(now/1000);
      const peers=this.ctx.getWebSockets().map(attachment).filter((peer):peer is SocketAttachment=>peer?.player.id===data.player.id);
      const last=Math.max(this.lastBeachActionAt.get(data.player.id)??-Infinity,data.lastBeachActionAt??-Infinity,...peers.map(peer=>peer.lastBeachActionAt??-Infinity));
      const prior=this.beachActions.get(definition.id);
      if(definition.id==='sandcastle'&&!prior)this.castleReceipts.clear();
      if(prior?.actionId===actionId || (definition.id==='sandcastle'&&(this.castleReceipts.has(actionId)||prior?.stage===3)))return;
      if (now-last<750 || (prior&&now-prior.at*1000<500)) return;
      const point=this.creaturePoint(definition.id,now/1000);
      const player=this.players().find(player=>player.id===data.player.id)??data.player,body=playerPosePosition(player);
      if (!point || !isStandable(point.x,point.z) || point.z<1.2 || Math.hypot(body.x-point.x,body.z-point.z)>definition.radius+.5) return;
      const petDistance=Math.hypot(body.x-point.x,body.z-point.z);
      if(definition.id==='dog'&&(player.moving||player.action||petDistance<.80||petDistance>1.12)){
        try{socket.send(JSON.stringify({type:'beach-action-blocked',id:'dog',reason:player.moving?'moving':player.action?'busy':petDistance<.80?'too-close':'too-far'}));}catch{}return;
      }
      const rotation=(definition.id==='dog'||definition.id==='volleyball')&&Math.hypot(point.x-body.x,point.z-body.z)>.01?Math.atan2(point.x-body.x,point.z-body.z):typeof value.rotation==='number'?value.rotation:player.rotation;
      const event:BeachLifeEvent={type:'beach-life',id:definition.id,action:definition.action,actionId,at:now/1000,...point,rotation:((rotation%(Math.PI*2))+Math.PI*2)%(Math.PI*2),...(definition.id==='dog'?{playerId:data.player.id}:{})};
      if(definition.id==='sandcastle'){event.stage=Math.min(3,(prior?.stage??0)+1);this.castleReceipts.set(actionId,event.at);}
      if(definition.id==='volleyball'){
        const end=beachLifePosition('volleyball',event.at+3,event,{isStandable:(x,z)=>isStandable(x,z)&&!creatureRollBlocked({x,z},this.creatureMotions,event.at,point)});
        event.endX=end.x;event.endZ=end.z;
      }
      this.beachActions.set(definition.id,event);this.seenBeachActions.set(actionId,now);this.lastBeachActionAt.set(data.player.id,now);
      for (const peer of this.ctx.getWebSockets()) {
        const other=attachment(peer);
        if (other?.player.id===data.player.id) {try {peer.serializeAttachment({...other,lastBeachActionAt:now});} catch { /* Checkpoints on the remaining peers retain this action. */ }}
      }
      this.recomputeCreatures(now/1000);
      this.checkpointBeachActions(now/1000);
      this.broadcast(event);
      return;
    }
    if (value.type !== 'pose') return;
    let pose = seaPose(value);
    if (!pose) return;
    if(pose.action==='mine') {
      const active=this.activeMining(this.miningRow(data.player.id));
      if(!active||active.actionId!==pose.actionId||!isNearMiningSite(data.player))return;
      pose={...pose,actionProgress:miningProgress(active,now)};
    }
    const before=data.player;
    const transient=pose.action==='jump'||pose.action==='emote';
    const restarted=transient&&pose.action===before.action&&(pose.actionProgress??0)<(before.actionProgress??0);
    const changed=pose.action!==before.action||pose.emote!==before.emote||pose.actionId!==before.actionId||pose.moving!==before.moving||pose.running!==before.running||pose.seatId!==before.seatId||pose.seatLeaving!==before.seatLeaving||restarted;
    // A selection, cancellation or stop is not a redundant movement sample.
    // Forced heartbeats can arrive inside the sampling interval; dropping one
    // would also discard the client's pending final state until its next beat.
    if (!changed && now - data.lastPoseAt < 80) return;
    const elapsed = Math.min(2, Math.max(0, now - data.lastPoseAt) / 1000);
    if (Math.hypot(pose.x - data.player.x, pose.z - data.player.z) > elapsed * 12 + 0.8) return;
    const requested={action:pose.action??'idle',...(pose.actionId?{actionId:pose.actionId}:{}),...(pose.emote?{emote:pose.emote}:{}),...(pose.seatId?{seatId:pose.seatId}:{}),...(pose.seatLeaving?{seatLeaving:true}:{})};
    const players=this.players();
    const candidateSeatId=pose.seatId;
    if (pose.action === 'sit' && players.some(player => player.id !== data.player.id && player.action === 'sit' && player.seatId === candidateSeatId)) {
      try {socket.send(JSON.stringify({type:'pose-correction',player:data.player,reason:'seat-taken',requested}));} catch {}
      return;
    }
    const current=players.find(player=>player.id===before.id)??before;
    const collision=resolvePlayerPoseCollision(current,pose,players,before.id,this.reservedSledLanding(before.id));
    if(creatureMoveBlocked(playerPosePosition(current),playerPosePosition(collision.pose),this.creatureMotions,now/1000)){
      collision.pose={...current,moving:false};collision.blocked=true;
    }
    pose=collision.pose;
    if(pose.action!=='mine'&&(before.action==='mine'||pose.moving||pose.action!==undefined))this.cancelMining(this.miningRow(before.id));
    const {action:_action,actionProgress:_progress,actionId:_actionId,seatId:_seat,seatLeaving:_leaving,emote:_emote,running:_running,...standing} = before;
    data.player = { ...standing, ...pose };
    if(this.sledLobby.waitingId===before.id&&(pose.moving||pose.action||!isNearSledStart(pose)))void this.withdrawSledReady(before.id,now);
    data.lastPoseAt = now;
    if(pose.action!==before.action||pose.seatId!==before.seatId||(before.moving&&!pose.moving)||now-(data.lastSavedAt??0)>=5000){
      this.saveRestingPose(data.player,now);data.lastSavedAt=now;
    }
    socket.serializeAttachment(data);
    // One guest has one canonical avatar across tabs. Keeping only the sender
    // current would let an older tab resurrect a cleared gesture on departure.
    for (const peer of this.ctx.getWebSockets()) {
      if (peer === socket) continue;
      const other=attachment(peer);
      if (other?.player.id === data.player.id) peer.serializeAttachment({...other,player:data.player,lastPoseAt:now});
    }
    if (collision.blocked) {try {socket.send(JSON.stringify({type:'pose-correction',player:data.player,reason:'player-blocked',requested}));} catch {}}
    this.broadcast({ type: 'pose', player: data.player }, socket);
  }
  webSocketClose(socket: SeaSocket, _code: number, _reason: string, _wasClean: boolean) {
    const now=Date.now();
    this.settleSledActivity(now);
    // Switching to a messenger can briefly hide the beach while the invite is shared.
    const keepWaiting = _code === 1000 && _reason === 'background';
    const data = attachment(socket);
    if (data && !this.hasAlias(data.player.id) && !this.policyUntil(data.player.id)) {
      const latest = this.players().find(player=>player.id===data.player.id) ?? data.player;
      if(!this.isSledRider(data.player.id))this.saveRestingPose(latest,now);
      if(!this.ctx.getWebSockets().some(peer=>peer!==socket&&attachment(peer)?.player.id===data.player.id)){
        this.cancelMining(this.miningRow(data.player.id));
        if (!keepWaiting) void this.withdrawSledReady(data.player.id,now);
        void this.recordSledSteer(data.player.id,0,now);
      }else if(data.sledCourseRevision===SLED_COURSE_REVISION&&!this.hasRegisteredSledSocket(data.player.id,socket)){
        if (!keepWaiting) void this.withdrawSledReady(data.player.id,now);
        if(this.sledRace?.courseRevision===SLED_COURSE_REVISION)void this.recordSledSteer(data.player.id,0,now);
      }
    }
    try { socket.close(1000, 'closed'); } catch {}
    this.broadcast({ type: 'players', players: this.players(socket) }, socket);
    void this.scheduleRoomAlarm();
  }
  webSocketError(socket: SeaSocket, _error: unknown) { this.webSocketClose(socket, 1011, '', false); }
}

export async function handleSeaRequest(request: Request, env: SeaEnv): Promise<Response> {
  try {
    const url = new URL(request.url);
    const localHttp = url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
    if (url.protocol !== 'https:' && !localHttp) return seaFailure(403, 'https_required');
    if (url.search) return seaFailure(400, 'query_not_allowed');
    const origin = request.headers.get('Origin');
    if (request.headers.get('Sec-Fetch-Site') === 'cross-site' || (origin !== null && origin !== url.origin)) return seaFailure(403, 'origin_rejected');
    const session = url.pathname === '/api/sea/session';
    const roomMatch = url.pathname.match(/^\/api\/sea\/rooms\/([^/]+)(\/boats(?:\/[^/]+)?|\/socket|\/mining|\/skipping|\/sled|\/evening|\/wardrobe(?:\/equip)?|\/recovery|\/connection|\/moderation-state|\/reports)$/);
    if (!session && !roomMatch) return seaFailure(404, 'not_found');
    const socket = roomMatch?.[2] === '/socket';
    const reports = roomMatch?.[2] === '/reports';
    if (reports && !env.SEA_OPERATIONS) return seaFailure(503, 'report_unavailable');
    const allowed = session ? request.method === 'POST' : roomMatch?.[2]==='/wardrobe'?request.method==='GET':roomMatch?.[2]==='/wardrobe/equip'?request.method==='POST':['/skipping','/sled','/evening'].includes(roomMatch?.[2]||'')?request.method==='GET'||request.method==='POST':socket||roomMatch?.[2]==='/connection'||roomMatch?.[2]==='/moderation-state' ? request.method === 'GET' : roomMatch?.[2] === '/boats'||roomMatch?.[2]==='/mining'||roomMatch?.[2]==='/recovery'||roomMatch?.[2]==='/reports' ? request.method === 'POST' : request.method === 'GET' || request.method === 'DELETE';
    if (!allowed) return seaFailure(405, 'method_not_allowed');
    if ((request.method !== 'GET' || socket) && origin !== url.origin) return seaFailure(403, 'origin_rejected');
    let token = guestToken(request);
    if (!session && !token) return seaFailure(401, 'session_required');
    const body = request.method === 'POST' ? await readSeaJson(request) : undefined;
    if (session && body!.roomId !== undefined && !isRoomId(body!.roomId)) return seaFailure(400, 'invalid_room');
    const cookies = request.headers.get('Cookie');
    const savedHome = readSeaCookie(cookies, 'osey_sea_home', /^[a-f0-9-]{36}$/);
    const legacyRoom = readSeaCookie(cookies, 'osey_sea_room', /^[a-f0-9-]{36}$/);
    const home = isRoomId(savedHome) ? savedHome : isRoomId(legacyRoom) ? legacyRoom : undefined;
    const roomId = session ? (body!.roomId as string | undefined) ?? home ?? crypto.randomUUID() : roomMatch![1];
    if (!isRoomId(roomId)) return seaFailure(400, 'invalid_room');
    token ??= newGuestToken();
    const id = await publicGuestId(token);
    const headers = new Headers({ 'x-sea-guest-id': id });
    if (body) headers.set('Content-Type', 'application/json');
    if (socket && request.headers.get('Upgrade')) headers.set('Upgrade', request.headers.get('Upgrade')!);
    const forwarded = new Request(`https://sea.internal${session ? '/session' : roomMatch![2]}`, { method: request.method, headers, ...(body ? { body: JSON.stringify(body) } : {}) });
    const response = await env.SEA_ROOMS.get(env.SEA_ROOMS.idFromName(roomId.toLowerCase())).fetch(forwarded);
    if(roomMatch?.[2]==='/recovery'&&body?.action==='redeem'&&response.ok){
      const result=new Response(response.body,{status:response.status,headers:response.headers});
      const secure=localHttp?'':'; Secure';
      for(const name of ['osey_sea_room','osey_sea_home'])result.headers.append('Set-Cookie',`${name}=${roomId.toLowerCase()}; Max-Age=31536000; Path=/api/sea${secure}; HttpOnly; SameSite=Lax`);
      return result;
    }
    if (reports && response.ok) {
      const prepared = await response.json() as { report: Record<string,unknown> };
      const receipt = await env.SEA_OPERATIONS!.get(env.SEA_OPERATIONS!.idFromName('osey-sea-operations-v1')).fetch(new Request('https://operations.internal/ingest/report', { method:'POST',headers:{'Content-Type':'application/json','x-sea-source':'room-gateway'},body:JSON.stringify({...prepared.report,roomId:roomId.toLowerCase()}) }));
      if (!receipt.ok) return receipt;
      const value = await receipt.json() as {reportId?:unknown;status?:unknown};
      if (value.reportId !== String(body!.reportId).toLowerCase() || value.status !== 'received') return seaFailure(503,'report_unavailable');
      return seaJson({reportId:value.reportId,status:'received'},receipt.status);
    }
    if (!session || !response.ok) return response;
    const value = await response.json() as Record<string, unknown>;
    const homeRoomId = (home ?? roomId).toLowerCase();
    const result = seaJson({ ...value, roomId: roomId.toLowerCase(), homeRoomId });
    const secure = localHttp ? '' : '; Secure';
    result.headers.append('Set-Cookie', `osey_sea_guest=${token}; Max-Age=31536000; Path=/api/sea${secure}; HttpOnly; SameSite=Lax`);
    result.headers.append('Set-Cookie', `osey_sea_room=${roomId.toLowerCase()}; Max-Age=31536000; Path=/api/sea${secure}; HttpOnly; SameSite=Lax`);
    result.headers.append('Set-Cookie', `osey_sea_home=${homeRoomId}; Max-Age=31536000; Path=/api/sea${secure}; HttpOnly; SameSite=Lax`);
    return result;
  } catch (error) { return error instanceof SeaError ? seaFailure(error.status, error.message) : seaFailure(503, 'temporarily_unavailable'); }
}
