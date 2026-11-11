import { seatById, seatMotion, emoteById, type EmoteId } from '../public/sea/harbor-actions.js';
import { projectToHarbor, benchApproach, PLAYER_CLEARANCE } from '../public/sea/harbor-layout.js';
import { badgeById, badgeForGuest, type BadgeId } from '../public/sea/social-actions.js';
import { isNearMiningSite, MINING_BOAT_EFFECT, MINING_SITE, MINING_INSTALLATION_OBSTACLES } from '../public/sea/mining-rules.js';

export type SeaColor = 'cream' | 'blue' | 'rose' | 'mint';
export type SeaGender = 'male' | 'female';
export type SeaProfile = { id: string; nickname: string; gender: SeaGender; color: SeaColor; badge: BadgeId };
export type PublicBoat = { id: string; ownerId: string; number: number; color: SeaColor; createdAt: number; effect?: 'mining-glow' };
export type OwnBoat = PublicBoat & { text: string };
export type SeaPose = { x: number; z: number; rotation: number; moving: boolean; running?: boolean; action?: 'jump' | 'sit' | 'emote' | 'mine'; actionProgress?: number; seatId?: string; seatLeaving?: true; emote?: EmoteId; actionId?: string };
export type SeaPlayer = SeaProfile & SeaPose;
export const SEA_LIMITS = { guestBoats: 32, roomBoats: 512, profiles: 2048, connections: 24, bodyBytes: 2048, socketBytes: 512 } as const;
export const SEA_HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
export class SeaError extends Error {
  status: number;
  constructor(status: number, code: string) { super(code); this.status = status; }
}
export function seaJson(value: unknown, status = 200): Response { return Response.json(value, { status, headers: SEA_HEADERS }); }
export function seaFailure(status: number, code: string): Response { return seaJson({ error: code }, status); }
export function isRoomId(value: unknown): value is string { return typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value); }
export function readSeaCookie(cookies: string | null, name: string, pattern: RegExp): string | undefined {
  const values = (cookies ?? '').split(';').map(part => part.trim()).filter(part => part.startsWith(`${name}=`));
  if (values.length !== 1) return;
  const value = values[0].slice(name.length + 1);
  return pattern.test(value) ? value : undefined;
}
export function guestToken(request: Request) { return readSeaCookie(request.headers.get('Cookie'), 'osey_sea_guest', /^[a-f0-9]{64}$/); }
export async function publicGuestId(token: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`osey-sea-v1:${token}`));
  return Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, '0')).join('');
}
export function newGuestToken() { return Array.from(crypto.getRandomValues(new Uint8Array(32)), value => value.toString(16).padStart(2, '0')).join(''); }
export const SEA_RECOVERY_LIMITS = { ttlMs: 30 * 24 * 60 * 60 * 1000, createWindowMs: 60 * 60 * 1000, creates: 5, redeemWindowMs: 15 * 60 * 1000, redeems: 5, roomRedeems: 60 } as const;
export async function recoveryCodeHash(code: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`osey-sea-recovery-v1:${code}`));
  return Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, '0')).join('');
}
export async function readSeaJson(request: Request): Promise<Record<string, unknown>> {
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') throw new SeaError(415, 'json_required');
  if (Number(request.headers.get('Content-Length') ?? 0) > SEA_LIMITS.bodyBytes) throw new SeaError(413, 'body_too_large');
  const reader = request.body?.getReader();
  if (!reader) throw new SeaError(400, 'invalid_json');
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.byteLength;
      if (length > SEA_LIMITS.bodyBytes) throw new SeaError(413, 'body_too_large');
      chunks.push(chunk.value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  try {
    const value: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value as Record<string, unknown>;
  } catch { throw new SeaError(400, 'invalid_json'); }
}
export function seaColor(value: unknown, fallback: SeaColor = 'cream'): SeaColor {
  if (value === undefined) return fallback;
  if (value === 'cream' || value === 'blue' || value === 'rose' || value === 'mint') return value;
  throw new SeaError(400, 'invalid_color');
}
export function seaGender(value: unknown, fallback: SeaGender = 'male'): SeaGender {
  if (value === undefined) return fallback;
  if (value === 'male' || value === 'female') return value;
  throw new SeaError(400, 'invalid_gender');
}
export function seaBadge(value: unknown, id: string, fallback?: unknown): BadgeId {
  if (value === undefined) return (badgeById(fallback) ?? badgeForGuest(id)).id;
  const badge = badgeById(value);
  if (badge) return badge.id;
  throw new SeaError(400, 'invalid_badge');
}
export function nickname(value: unknown, fallback: string): string {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !value.trim() || [...value.trim()].length > 16 || /[\p{Cc}\p{Cf}]/u.test(value)) throw new SeaError(400, 'invalid_nickname');
  return value.trim();
}
export function letterText(value: unknown): string {
  if (value === undefined) return '';
  if (typeof value !== 'string' || [...value].length > 80 || /\p{Cc}/u.test(value.replace(/[\n\t]/g, '')) || /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(value)) throw new SeaError(400, 'invalid_text');
  return value;
}
export function publicBoat(boat: OwnBoat): PublicBoat {
  return { id: boat.id, ownerId: boat.ownerId, number: boat.number, color: boat.color, createdAt: boat.createdAt, ...(boat.effect===MINING_BOAT_EFFECT?{effect:MINING_BOAT_EFFECT}:{}) };
}
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
// Project onto the nearest point of the beach or dock, never onto open water.
export function seaPose(value: Record<string, unknown>): SeaPose | undefined {
  const { x, z, rotation, moving } = value;
  if (typeof x !== 'number' || typeof z !== 'number' || typeof rotation !== 'number' || typeof moving !== 'boolean' || ![x, z, rotation].every(Number.isFinite)) return;
  if(value.running!==undefined&&typeof value.running!=='boolean')return;
  if(value.seatLeaving!==undefined&&typeof value.seatLeaving!=='boolean')return;
  if(value.actionId!==undefined&&!isRoomId(value.actionId))return;
  const point=projectToHarbor(x,z),run=value.running===true&&moving?{running:true}:{};
  const token=typeof value.actionId==='string'?{actionId:value.actionId.toLowerCase()}:{};
  if (value.action !== undefined && value.action !== 'idle') {
    if (value.action !== 'jump' && value.action !== 'sit' && value.action !== 'emote' && value.action !== 'mine') return;
    if (typeof value.actionProgress !== 'number' || !Number.isFinite(value.actionProgress) || value.actionProgress < 0 || value.actionProgress > 1) return;
    if (value.action === 'mine') {
      if (!token.actionId || !isNearMiningSite({x,z}) || !isNearMiningSite(point)) return;
      return {...point,...token,rotation:((rotation % (2*Math.PI))+2*Math.PI)%(2*Math.PI),moving:false,action:'mine',actionProgress:value.actionProgress};
    }
    if (value.action === 'emote') {
      const emote=emoteById(value.emote);
      if (!emote) return;
      return {...point,...token,rotation:((rotation % (2*Math.PI))+2*Math.PI)%(2*Math.PI),moving:false,action:'emote',emote:emote.id,actionProgress:value.actionProgress};
    }
    if (value.action === 'jump') return {...point,...run,...token,rotation:((rotation % (2*Math.PI))+2*Math.PI)%(2*Math.PI),moving,action:'jump',actionProgress:value.actionProgress};
    const seat = seatById(value.seatId);
    if (!seat || Math.hypot(x-seat.x,z-seat.z)>1.85) return;
    return {x:seat.x,z:seat.z,rotation:seat.rotation,moving:false,action:'sit',actionProgress:value.actionProgress,seatId:seat.id,...(value.seatLeaving===true?{seatLeaving:true as const}:{})};
  }
  return { ...point,...run, rotation: ((rotation % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), moving };
}

/** Seat packets reserve a canonical seat; their actual body walks its shared path. */
export function playerPosePosition(pose: SeaPose): {x:number;z:number} {
  const seat=pose.action==='sit'?seatById(pose.seatId):undefined;
  if (!seat) return {x:pose.x,z:pose.z};
  const approach=benchApproach(seat),motion=seatMotion(pose.actionProgress??1,pose.seatLeaving===true);
  return {x:approach.x+(seat.x-approach.x)*motion.offset,z:approach.z+(seat.z-approach.z)*motion.offset};
}

/** Shared by the room and two-engine network checks; does not mutate its inputs. */
export function resolvePlayerPoseCollision(previous:SeaPose,candidate:SeaPose,players:readonly SeaPlayer[],ownId:string,reserved:readonly {x:number;z:number}[]=[]): {pose:SeaPose;blocked:boolean} {
  const start=playerPosePosition(previous),end=playerPosePosition(candidate);
  const dx=end.x-start.x,dz=end.z-start.z,lengthSq=dx*dx+dz*dz;
  const epsilon=1e-10;
  const circles=[...players.filter(player=>player.id!==ownId).map(player=>({...playerPosePosition(player),radius:PLAYER_CLEARANCE})),...reserved.map(point=>({...point,radius:PLAYER_CLEARANCE})),{x:MINING_SITE.x,z:MINING_SITE.z,radius:MINING_SITE.radius+.50},...MINING_INSTALLATION_OBSTACLES.map(p=>({x:p.x,z:p.z,radius:p.radius+.50}))];
  const blocked=circles.some(body=>{
    const sx=start.x-body.x,sz=start.z-body.z,clearanceSq=body.radius*body.radius;
    if (!Number.isFinite(body.x)||!Number.isFinite(body.z)) return false;
    const before=sx*sx+sz*sz,dot=sx*dx+sz*dz;
    if (before<clearanceSq-epsilon) {
      const ex=end.x-body.x,ez=end.z-body.z,after=ex*ex+ez*ez;
      // A legacy overlap may escape, but cannot move through or deeper into a body.
      return !(lengthSq>epsilon&&after>before+epsilon&&dot>=-epsilon);
    }
    const t=lengthSq>epsilon?Math.max(0,Math.min(1,-dot/lengthSq)):0;
    const nearX=sx+dx*t,nearZ=sz+dz*t;
    return nearX*nearX+nearZ*nearZ<clearanceSq-epsilon;
  });
  if (!blocked) return {pose:candidate,blocked:false};
  // A scripted seat must keep its accepted phase and occupancy claim together.
  if (previous.action==='sit'||candidate.action==='sit') return {pose:previous,blocked:true};
  const {running,...rest}=candidate;
  return {pose:{...rest,x:start.x,z:start.z,moving:false},blocked:true};
}
