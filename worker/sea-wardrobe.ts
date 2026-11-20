import { WARDROBE_ITEMS, WARDROBE_SLOTS, readWardrobeAppearance, wardrobeItem, type WardrobeAppearance, type WardrobeItemId, type WardrobeState } from '../public/sea/wardrobe.js';
import { SeaError, readSeaJson, seaJson } from './sea-core.ts';

type Storage={sql:{exec<T extends Record<string,unknown>=Record<string,unknown>>(query:string,...values:(string|number)[]):Iterable<T>};transactionSync<T>(run:()=>T):T};
type Evidence={sledFinished?:boolean;skipping20m?:boolean;boatLaunched?:boolean};
type Options={evidence(id:string):Evidence;assertWritable(id:string):void;notify(id:string,event:{type:'wardrobe-state';wardrobe:WardrobeState}):void;broadcast(event:{type:'wardrobe';guestId:string;equipped:WardrobeAppearance}):void};
type Row={ownerId:string;unlocked:number;equipped:string;windowAt:number;changes:number;lastEquipAt:number};
const EQUIP_WINDOW_MS=10000,EQUIP_LIMIT=12,EQUIP_INTERVAL_MS=350;

/** One small durable record per existing room guest; only server evidence grants items. */
export class SeaWardrobe {
  private storage:Storage;
  private options:Options;
  constructor(storage:Storage,options:Options){
    this.storage=storage;this.options=options;
    storage.sql.exec("CREATE TABLE IF NOT EXISTS sea_wardrobe (ownerId TEXT PRIMARY KEY, unlocked INTEGER NOT NULL DEFAULT 0, equipped TEXT NOT NULL DEFAULT '{}', windowAt INTEGER NOT NULL DEFAULT 0, changes INTEGER NOT NULL DEFAULT 0, lastEquipAt INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID");
  }
  private row(id:string):Row|undefined{return Array.from(this.storage.sql.exec<Row>('SELECT * FROM sea_wardrobe WHERE ownerId = ?',id))[0];}
  private decode(row:Row|undefined):WardrobeState {
    const mask=Number.isSafeInteger(row?.unlocked)?Number(row?.unlocked)&7:0;
    const unlocked=WARDROBE_ITEMS.filter((_,index)=>(mask&(1<<index))!==0).map(item=>item.id);
    let value:unknown;try{value=JSON.parse(row?.equipped??'{}');}catch{value={};}
    const equipped=readWardrobeAppearance(value);
    for(const slot of WARDROBE_SLOTS)if(!unlocked.includes(equipped[slot] as WardrobeItemId))equipped[slot]=null;
    return {unlocked,equipped};
  }
  private sync(id:string,extra:Evidence={}):{state:WardrobeState;changed:boolean} {
    const evidence={...this.options.evidence(id),...extra},row=this.row(id);
    const previous=this.decode(row),mask=previous.unlocked.reduce((value,id)=>value|(1<<WARDROBE_ITEMS.findIndex(item=>item.id===id)),0);
    const nextMask=mask|(evidence.sledFinished===true?1:0)|(evidence.skipping20m===true?2:0)|(evidence.boatLaunched===true?4:0);
    if(nextMask!==mask)this.storage.sql.exec('INSERT INTO sea_wardrobe(ownerId,unlocked) VALUES(?,?) ON CONFLICT(ownerId) DO UPDATE SET unlocked=excluded.unlocked',id,nextMask);
    return {state:nextMask!==mask?this.decode({...row,ownerId:id,unlocked:nextMask,equipped:row?.equipped??'{}',windowAt:row?.windowAt??0,changes:row?.changes??0,lastEquipAt:row?.lastEquipAt??0}):previous,changed:nextMask!==mask};
  }
  state(id:string):WardrobeState{return this.storage.transactionSync(()=>this.sync(id).state);}
  appearance(id:string):WardrobeAppearance{return this.decode(this.row(id)).equipped;}
  hasRecord(id:string):boolean{return this.decode(this.row(id)).unlocked.length>0;}
  refresh(id:string,extra:Evidence={}):WardrobeState {
    const result=this.storage.transactionSync(()=>this.sync(id,extra));
    if(result.changed)this.options.notify(id,{type:'wardrobe-state',wardrobe:result.state});
    return result.state;
  }
  equip(id:string,body:Record<string,unknown>,now=Date.now()):WardrobeState {
    const {slot,itemId}=body,item=wardrobeItem(itemId);
    if(Object.keys(body).length!==2||Object.keys(body).some(key=>key!=='slot'&&key!=='itemId')||!WARDROBE_SLOTS.includes(slot as 'hat')||(itemId!==null&&(!item||item.slot!==slot)))throw new SeaError(400,'invalid_wardrobe_action');
    this.options.assertWritable(id);
    const result=this.storage.transactionSync(()=>{
      const {state}=this.sync(id);
      if(itemId!==null&&!state.unlocked.includes(itemId as WardrobeItemId))throw new SeaError(409,'wardrobe_item_locked');
      if(state.equipped[slot as keyof WardrobeAppearance]===itemId)return {state,changed:false};
      const row=this.row(id),windowAt=row&&now>=row.windowAt&&now-row.windowAt<EQUIP_WINDOW_MS?row.windowAt:now;
      const changes=windowAt===row?.windowAt?row.changes:0;
      if(changes>=EQUIP_LIMIT||(row&&now>=row.lastEquipAt&&now-row.lastEquipAt<EQUIP_INTERVAL_MS))throw new SeaError(429,'wardrobe_rate_limited');
      state.equipped[slot as keyof WardrobeAppearance]=itemId as WardrobeItemId|null;
      this.storage.sql.exec('INSERT INTO sea_wardrobe(ownerId,equipped,windowAt,changes,lastEquipAt) VALUES(?,?,?,?,?) ON CONFLICT(ownerId) DO UPDATE SET equipped=excluded.equipped,windowAt=excluded.windowAt,changes=excluded.changes,lastEquipAt=excluded.lastEquipAt',id,JSON.stringify(state.equipped),windowAt,changes+1,now);
      return {state,changed:true};
    });
    if(result.changed){this.options.broadcast({type:'wardrobe',guestId:id,equipped:result.state.equipped});this.options.notify(id,{type:'wardrobe-state',wardrobe:result.state});}
    return result.state;
  }
  async handle(request:Request,id:string):Promise<Response> {
    const path=new URL(request.url).pathname;
    if(path==='/wardrobe'&&request.method==='GET')return seaJson(this.state(id));
    if(path==='/wardrobe/equip'&&request.method==='POST')return seaJson(this.equip(id,await readSeaJson(request)));
    throw new SeaError(405,'method_not_allowed');
  }
}
