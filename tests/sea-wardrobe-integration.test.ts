import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {readWardrobeAppearance,readWardrobeState} from '../public/sea/wardrobe.js';

const appSource=readFileSync(new URL('../public/sea/app.js',import.meta.url),'utf8');
const worldSource=readFileSync(new URL('../public/sea/world.js',import.meta.url),'utf8');
const empty={hat:null,trail:null,boat:null},hat={...empty,hat:'beach-bucket-hat'};
const plain=(value:unknown)=>JSON.parse(JSON.stringify(value));
function between(source:string,start:string,end:string){const from=source.indexOf(start),until=source.indexOf(end,from);assert.ok(from>=0&&until>from);return source.slice(from,until);}

function appFixture(){
  const pending:{resolve:(value:unknown)=>void;done:Promise<unknown>}[]=[],rendered:any[]=[];
  const context=createContext({readWardrobeAppearance,readWardrobeState,me:{id:'self'},players:new Map(),publicBoats:new Map(),wardrobeAppearances:new Map(),
    wardrobeState:readWardrobeState(null),wardrobeRevision:0,wardrobeBusy:false,wardrobeError:'',destroyed:false,panel:'wardrobe',
    world:{setWardrobe:(value:unknown)=>rendered.push(plain(value)),removeBoat(){}},renderPanel(){},photoOpen:()=>false,tell(){},roomPath:(suffix:string)=>suffix,
    api:()=>{let resolve:(value:unknown)=>void=()=>{};const done=new Promise(value=>{resolve=value;});pending.push({resolve,done});return done;},
    boatRepliesUi:{refresh(){}},refreshReplyNotice:async()=>{},ownRecords:new Map(),updateCounts(){},openPanel(){},selectedId:null,
  });
  runInContext(between(appSource,'let wardrobeUpdates = 0;','async function equipWardrobe('),context);
  runInContext(between(appSource,'function removeBoat(id)','function syncPlayers()'),context);
  return {context,pending,rendered,flush:()=>new Promise<void>(resolve=>queueMicrotask(()=>queueMicrotask(resolve)))};
}

test('a newer reconnect snapshot supersedes an earlier wardrobe request and privately refreshes earned inventory',async()=>{
  const f=appFixture();
  const earlier=f.context.loadWardrobe();assert.equal(f.pending.length,1);
  f.context.applyWardrobeSnapshot({self:hat});
  assert.equal(f.pending.length,2,'each accepted snapshot refreshes own private inventory after missed events');
  assert.deepEqual(plain(f.context.wardrobeState.equipped),hat,'the snapshot immediately updates equipment');
  assert.deepEqual(plain(f.context.wardrobeState.unlocked),[],'public appearance never invents unlocked inventory');
  f.pending[0].resolve({unlocked:[],equipped:empty});await earlier;
  assert.deepEqual(f.rendered.at(-1).self,hat,'the old HTTP response cannot undo newer socket equipment');
  f.pending[1].resolve({unlocked:['beach-bucket-hat'],equipped:hat});await f.flush();
  assert.deepEqual(plain(f.context.wardrobeState),{unlocked:['beach-bucket-hat'],equipped:hat});assert.equal(f.context.wardrobeBusy,false);
});

test('a newer private grant wins over the reconnect refresh and malformed snapshots start no request',async()=>{
  const f=appFixture();for(const value of [null,[],1,'bad'])f.context.applyWardrobeSnapshot(value);assert.equal(f.pending.length,0);
  f.context.applyWardrobeSnapshot({self:empty});assert.equal(f.pending.length,1);
  f.context.applyOwnWardrobe({unlocked:['beach-bucket-hat'],equipped:hat},{fromSocket:true,notify:false});
  f.pending[0].resolve({unlocked:[],equipped:empty});await f.flush();
  assert.deepEqual(plain(f.context.wardrobeState),{unlocked:['beach-bucket-hat'],equipped:hat});
});

test('app cleanup removes departed guests while retaining local, live and offline boat-owner appearance',()=>{
  const f=appFixture();
  f.context.players.set('live',{});f.context.publicBoats.set('saved',{ownerId:'offline'});
  for(const id of ['self','live','offline','departed'])f.context.wardrobeAppearances.set(id,hat);
  assert.equal(f.context.pruneWardrobeAppearances(),true);
  assert.deepEqual([...f.context.wardrobeAppearances.keys()].sort(),['live','offline','self']);
  f.context.removeBoat('saved');
  assert.equal(f.context.wardrobeAppearances.has('offline'),false,'removing the last saved boat releases its absent owner');
  assert.deepEqual(Object.keys(f.rendered.at(-1)).sort(),['live','self']);
});

function worldFixture(){
  const appearances=new Map<string,unknown>(),attached=new Map<string,unknown>(),forgotten:string[]=[];
  const group=()=>({position:{x:0,z:0,set(x:number,_y:number,z:number){this.x=x;this.z=z;}},rotation:{y:0},userData:{}});
  const avatar=group(),root={name:'same-visual-root'};
  const context=createContext({disposed:false,wardrobeAppearances:new Map(),localIdentity:{id:'old',nickname:'Name',gender:'male',color:'#fff',badge:'moon'},remotePlayers:new Map(),boatMap:new Map(),
    wardrobeVisuals:{setAppearance:(id:string,value:unknown)=>appearances.set(id,readWardrobeAppearance(value)),forgetAppearance:(id:string)=>{appearances.delete(id);attached.delete(id);forgotten.push(id);},removeAvatar:(id:string)=>attached.delete(id),attachAvatar:(id:string,value:unknown)=>attached.set(id,value)},
    readWardrobeAppearance,wake(){},petActions:new Map(),skippingActions:new Map(),sledWatch:null,stopWatchingSledRide(){},disposeBranch(){},
    avatar,localAvatar:{group:avatar,model:{root}},position:{x:1,z:5},groundHeight:()=>0,
    safeNickname:(value:string)=>value,safeColor:(value:string,fallback:string)=>value??fallback,badgeById:(value:string)=>value?{id:value}:null,badgeForGuest:()=>({id:'moon'}),
    buildAvatar:(identity:{id:string})=>{const rebuilt={name:'rebuilt'};attached.set(identity.id,rebuilt);return {group:group(),model:{root:rebuilt}};},
  });
  attached.set('old',root);
  runInContext(between(worldSource,'  function nameTagHeight(','  function buildAvatar('),context);
  runInContext(between(worldSource,'  function setLocalAvatar(','  function snapPlayer('),context);
  return {context,appearances,attached,forgotten,root};
}

test('world appearance replacement forgets only unused owners and leaves live avatars attached',()=>{
  const f=worldFixture();
  f.context.remotePlayers.set('live',{group:{}});f.context.boatMap.set('saved',{ownerId:'offline'});
  f.context.setWardrobe({old:hat,live:hat,offline:hat,departed:hat});
  f.context.setWardrobe({old:hat,live:hat,offline:hat});
  assert.equal(f.appearances.has('departed'),false);assert.ok(f.forgotten.includes('departed'));
  assert.equal(f.appearances.has('offline'),true);
  f.context.removePlayer('live');assert.equal(f.appearances.has('live'),false);
  f.context.remotePlayers.set('offline',{group:{}});f.context.removePlayer('offline');assert.equal(f.appearances.has('offline'),true,'a departed avatar keeps the choice on saved boats');
});

test('switching a local principal without rebuilding removes the old avatar mapping and keeps the new one',()=>{
  const f=worldFixture();f.context.setWardrobe({old:hat,new:{...empty,trail:'shore-footprints'}});
  f.context.setLocalAvatar({id:'new'});
  assert.deepEqual([...f.attached.keys()],['new']);assert.equal(f.attached.get('new'),f.root);
  assert.equal(f.appearances.has('old'),false,'an unused old principal does not retain a rig or appearance');
});

test('switching principal preserves an offline old-owner boat and a remote new-owner appearance',()=>{
  const f=worldFixture();f.context.boatMap.set('saved',{ownerId:'old'});f.context.remotePlayers.set('new',{group:{}});
  f.context.setWardrobe({old:hat,new:hat});f.context.setLocalAvatar({id:'new',nickname:'Changed'});
  assert.deepEqual([...f.attached.keys()],['new']);assert.equal(f.appearances.has('old'),true);
  assert.deepEqual(f.appearances.get('new'),hat,'removing a former remote view cannot prune the new local principal');
});
