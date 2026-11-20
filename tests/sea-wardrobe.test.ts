import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { SeaWardrobe } from '../worker/sea-wardrobe.ts';
import { SeaError } from '../worker/sea-core.ts';

function fixture() {
  const db = new DatabaseSync(':memory:');
  const evidence = new Map<string, {boatLaunched?:boolean;skipping20m?:boolean;sledFinished?:boolean}>();
  const privateEvents:any[] = [], publicEvents:any[] = [];
  const restricted = new Set<string>();
  const storage = { sql:{exec<T extends Record<string,unknown>>(query:string,...values:(string|number)[]):Iterable<T> {
    const statement=db.prepare(query);
    if(statement.columns().length)return statement.all(...values) as T[];
    statement.run(...values);return [];
  }},transactionSync<T>(run:()=>T):T {db.exec('BEGIN');try{const value=run();db.exec('COMMIT');return value;}catch(error){db.exec('ROLLBACK');throw error;}} };
  const create=()=>new SeaWardrobe(storage,{evidence:id=>evidence.get(id)??{},assertWritable(id){if(restricted.has(id))throw new SeaError(403,'temporarily_restricted');},notify:(id,event)=>privateEvents.push({id,...event}),broadcast:event=>publicEvents.push(event)});
  let wardrobe=create();
  const equip=(id:string,slot:unknown,itemId:unknown,now=1000)=>wardrobe.equip(id,{slot,itemId},now);
  return {db,evidence,privateEvents,publicEvents,restricted,equip,get wardrobe(){return wardrobe;},reload(){wardrobe=create();}};
}

test('only server evidence earns the three permanent items; locked inventory cannot be equipped',()=>{
  const f=fixture();try {
    assert.deepEqual(f.wardrobe.state('a'),{unlocked:[],equipped:{hat:null,trail:null,boat:null}});
    assert.throws(()=>f.equip('a','hat','beach-bucket-hat'),/wardrobe_item_locked/);
    f.evidence.set('a',{sledFinished:true});
    assert.deepEqual(f.wardrobe.state('a').unlocked,['beach-bucket-hat']);
    f.evidence.set('a',{boatLaunched:true,skipping20m:true});
    assert.deepEqual(f.wardrobe.state('a').unlocked,['beach-bucket-hat','shore-footprints','paper-boat-stars']);
    f.evidence.delete('a');f.reload();
    assert.equal(f.wardrobe.state('a').unlocked.length,3,'later deletion/pruning of source history does not remove earned items');
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sea_wardrobe').get()!.n,1,'fixed inventory creates one row per guest');
  } finally {f.db.close();}
});

test('equipment validates exact slot and ID, persists, and emits no private inventory to peers',()=>{
  const f=fixture();try {
    f.evidence.set('a',{sledFinished:true,boatLaunched:true,skipping20m:true});
    for(const body of [{slot:'hat',itemId:'paper-boat-stars'},{slot:'other',itemId:null},{slot:'hat',itemId:'unknown'},{slot:'hat',itemId:'beach-bucket-hat',unlocked:['beach-bucket-hat']}])assert.throws(()=>f.wardrobe.equip('a',body),/invalid_wardrobe_action/);
    const state=f.equip('a','hat','beach-bucket-hat');
    assert.equal(state.equipped.hat,'beach-bucket-hat');
    assert.deepEqual(f.publicEvents,[{type:'wardrobe',guestId:'a',equipped:{hat:'beach-bucket-hat',trail:null,boat:null}}]);
    assert.ok(f.privateEvents.some(event=>event.type==='wardrobe-state'&&event.id==='a'));
    f.reload();assert.deepEqual(f.wardrobe.appearance('a'),state.equipped);
    assert.equal(JSON.stringify(f.publicEvents).includes('unlocked'),false);
    assert.equal(f.equip('a','hat',null,1500).equipped.hat,null);
  } finally {f.db.close();}
});

test('idempotent retries do not consume the bounded equip budget and restrictions still apply',()=>{
  const f=fixture();try {
    f.evidence.set('a',{sledFinished:true});
    f.equip('a','hat','beach-bucket-hat');
    for(let n=0;n<30;n++)f.equip('a','hat','beach-bucket-hat',1001);
    assert.throws(()=>f.equip('a','hat',null,1001),/wardrobe_rate_limited/);
    for(let n=1;n<12;n++)f.equip('a','hat',n%2===1?null:'beach-bucket-hat',1000+n*500);
    assert.throws(()=>f.equip('a','hat','beach-bucket-hat',7500),/wardrobe_rate_limited/);
    f.reload();assert.throws(()=>f.equip('a','hat','beach-bucket-hat',7500),/wardrobe_rate_limited/);
    assert.equal(f.equip('a','hat','beach-bucket-hat',12000).equipped.hat,'beach-bucket-hat');
    f.restricted.add('a');assert.throws(()=>f.equip('a','hat',null,12500),/temporarily_restricted/);
  } finally {f.db.close();}
});
