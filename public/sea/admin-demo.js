import { AdminError } from './admin-client.js';

// Explicit synthetic fixtures. This module never imports or calls fetch/storage.
const ROOM_A = '00000000-0000-4000-8000-000000000101';
const ROOM_B = '00000000-0000-4000-8000-000000000102';
const TARGET_A = 'a'.repeat(64), TARGET_B = 'b'.repeat(64), TARGET_C = 'c'.repeat(64);
export function createDemoAdminClient({ now = Date.now } = {}) {
  const time = () => new Date(now()).toISOString();
  const reports = [
    { id:'00000000-0000-4000-8000-000000000201', roomId:ROOM_A, targetId:TARGET_A, targetNickname:'여행자 A', reason:'spam', status:'pending', createdAt:time(), updatedAt:time() },
    { id:'00000000-0000-4000-8000-000000000202', roomId:ROOM_B, targetId:TARGET_B, targetNickname:'여행자 B', reason:'blocking', status:'pending', createdAt:time(), updatedAt:time() },
    { id:'00000000-0000-4000-8000-000000000203', roomId:ROOM_A, targetId:TARGET_C, targetNickname:'여행자 C', reason:'inappropriate-name', status:'reviewing', createdAt:time(), updatedAt:time() },
  ];
  const rooms = [
    { roomId:ROOM_A, connections:3, limit:12, lockedUntil:null, players:[{id:TARGET_A,nickname:'여행자 A',gender:'neutral',color:'blue',badge:null,pose:'stand'},{id:TARGET_C,nickname:'여행자 C',gender:'neutral',color:'yellow',badge:null,pose:'sit'}], restrictions:[] },
    { roomId:ROOM_B, connections:2, limit:12, lockedUntil:null, players:[{id:TARGET_B,nickname:'여행자 B',gender:'neutral',color:'blue',badge:null,pose:'stand'}], restrictions:[] },
  ];
  const entries = [], receipts = new Map();
  const copy = value => structuredClone(value);
  function getRoom(id) {
    const room = rooms.find(item => item.roomId === id);
    if (!room) throw new AdminError('invalid_request',404);
    room.restrictions = room.restrictions.filter(item => Date.parse(item.expiresAt) > now());
    if (room.lockedUntil && Date.parse(room.lockedUntil) <= now()) room.lockedUntil = null;
    return room;
  }
  const record = (body, action) => {
    const entry = { id:crypto.randomUUID(), operatorId:'preview-operator', action, roomId:body.roomId, targetId:body.targetId, reportId:body.reportId, reason:body.reason, createdAt:time(), result:'ok' };
    entries.unshift(entry); return entry;
  };
  return {
    async session() { return { authenticated:true, operator:{id:'preview-operator'} }; },
    async overview() { return { counts:{pending:reports.filter(r=>r.status==='pending').length,reviewing:reports.filter(r=>r.status==='reviewing').length,resolved:reports.filter(r=>r.status==='resolved').length,rooms:rooms.length}, failures:[{category:'connection',count:2,lastAt:time()},{category:'boat-save',count:0,lastAt:null},{category:'recovery',count:1,lastAt:time()}], updatedAt:time() }; },
    async reports({ status } = {}) { return { reports:copy(reports.filter(r=>!status || r.status===status)), nextCursor:null }; },
    async rooms() { return {rooms:rooms.map(room=>({roomId:room.roomId,reportCount:reports.filter(r=>r.roomId===room.roomId).length,lastReportedAt:reports.find(r=>r.roomId===room.roomId)?.createdAt || null})),nextCursor:null}; },
    async room(id) { return copy({...getRoom(id),updatedAt:time()}); },
    async audit() { return { entries:copy(entries),nextCursor:null }; },
    async updateReport(id, body) {
      if (receipts.has(body.actionId)) return copy(receipts.get(body.actionId));
      const report = reports.find(item=>item.id===id);
      if (!report || !['pending','reviewing'].includes(report.status) || !['reviewing','resolved','dismissed'].includes(body.status) || body.status===report.status) throw new AdminError('conflict',409);
      report.status=body.status;report.updatedAt=time();
      record({...body,roomId:report.roomId,reportId:id,targetId:report.targetId},`report-${body.status}`);
      receipts.set(body.actionId,copy(report));return copy(report);
    },
    async action(body) {
      if (receipts.has(body.actionId)) return copy(receipts.get(body.actionId));
      const room=getRoom(body.roomId);
      if (body.kind==='restrict' || body.kind==='lock') {
        if (![15,60,1440].includes(body.durationMinutes)) throw new AdminError('invalid_request',400);
      }
      const expiresAt=new Date(now()+(body.durationMinutes || 0)*60_000).toISOString();
      if (body.kind==='restrict') {
        room.restrictions=room.restrictions.filter(r=>r.targetId!==body.targetId);
        room.restrictions.push({targetId:body.targetId,expiresAt,reason:body.reason});
      } else if (body.kind==='release') room.restrictions=room.restrictions.filter(r=>r.targetId!==body.targetId);
      else if (body.kind==='lock') room.lockedUntil=expiresAt;
      else if (body.kind==='unlock') room.lockedUntil=null;
      else throw new AdminError('invalid_request',400);
      const entry=record(body,body.kind);
      if (['restrict','lock'].includes(body.kind)) entry.expiresAt=expiresAt;
      const result={action:entry};receipts.set(body.actionId,copy(result));return copy(result);
    },
  };
}
