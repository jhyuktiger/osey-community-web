import type { SledChallenge } from './sled-records.js';
export type SledInboxEntry = { id:string; version:number; challengerNickname:string; targetTimeMs:number; timeMs:number; deltaMs:number; completedAt:number; expiresAt:number; unread:boolean };
export type SledInbox = { revision:number; unreadCount:number; entries:SledInboxEntry[] };
export type SledInboxState = { inbox:SledInbox; status:'pending'|'ready'|'unavailable'; loading:boolean; busy:boolean; pendingId:string|null; error:string };
export function readSledInbox(value:unknown):SledInbox|null;
export function createSledInboxController(options:{request:(body?:Record<string,unknown>)=>Promise<unknown>;onChange?:(state:SledInboxState)=>void;onNotice?:(inbox:SledInbox)=>void}):{
 getState():SledInboxState;sync(value:unknown,options?:{announce?:boolean}):boolean;load():Promise<boolean>;acknowledge():Promise<boolean>;counter(id:string,version:number):Promise<SledChallenge|null>;destroy():void;
};
export function renderSledInbox(options:{body:HTMLElement;state:SledInboxState;onCounter?:(id:string,version:number)=>void;onAcknowledge?:()=>void;onRetry?:()=>void;canStart?:boolean}):void;
