import test from 'node:test';
import assert from 'node:assert/strict';

type Action = { kind:'back' } | { kind:'href'; href:string };
type Guard = { setActive(value:boolean):void; request(action:Action):void; keep():void; leave():void };
type Context = { version:number;token:string;from:string;game:string;scrollY:number;focusId:string|null;createdAt:number };
type Runtime = {
  readGameReturnContext(value:unknown, options:{origin:string;referrer:string;game:string;now:number;maxAge?:number}):Context|null;
  createGameExitGuard(win:unknown,callbacks:{confirm:()=>void;pause:()=>void;resume:()=>void}):Guard;
  readPlayerMessage(event:unknown,source:unknown,origin:string):unknown;
};
async function runtime(){return await import(new URL('../public/game/runtime.js',import.meta.url).href) as Runtime;}

function browser(direct=false){
 const listeners=new Map<string,Set<(event:any)=>void>>(),tasks:(()=>void)[]=[],history=[{state:{source:'original'},url:'/academy'}, {state:{keep:'existing-game-state'},url:'/game?lang=ko'}];let index=1;
 if(direct){history.splice(0,1);index=0;}
 const assigned:string[]=[];const emit=(type:string,event:any)=>{for(const fn of listeners.get(type)||[])fn(event)};
 const win={location:{href:'https://osey.app/game?lang=ko',assign:(href:string)=>assigned.push(href)},crypto:{randomUUID:()=> '12345678-1234-5678-1234-567812345678'},
  addEventListener:(type:string,fn:(event:any)=>void)=>{if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type)!.add(fn)},removeEventListener:(type:string,fn:(event:any)=>void)=>listeners.get(type)?.delete(fn),
  history:{get state(){return history[index].state},get length(){return history.length},replaceState(state:any,_unused:string,url?:string){history[index]={state,url:url||history[index].url}},pushState(state:any,_unused:string,url:string){history.splice(index+1);history.push({state,url});index++},go(delta:number){tasks.push(()=>{const next=index+delta;if(next<0||next>=history.length)return;index=next;emit('popstate',{state:history[index].state})})},back(){this.go(-1)}}};
 return {win,assigned,history,get index(){return index},flush(){while(tasks.length)tasks.shift()!()},emit,listenerCount:(type:string)=>listeners.get(type)?.size||0};
}

test('game source context rejects stale, forged or mismatched origins and preserves an exact local source',async()=>{
 const r=await runtime();assert.equal(typeof r.readGameReturnContext,'function');const now=1800000000000;
 const good={version:1,token:'safe_token_123456',from:'/en/academy?topic=nodes#academy-published-videos',game:'/game?lang=en',scrollY:3351,focusId:null,createdAt:now-1000};
 const options={origin:'https://osey.app',referrer:'https://osey.app/en/academy?topic=nodes',game:'/game?lang=en',now};
 assert.deepEqual(r.readGameReturnContext(good,options),good);
 for(const value of [null,[],{...good,from:'//evil.test/a'},{...good,from:'/api/presence'},{...good,from:'/en/academy/../support'},{...good,from:'/en/guides/%2Fsecret'},{...good,token:'x'},{...good,token:{toString:()=>good.token}},{...good,from:'/search?q=\ud800'},{...good,scrollY:Infinity},{...good,createdAt:now-60001}])assert.equal(r.readGameReturnContext(value,options),null);
 assert.equal(r.readGameReturnContext(good,{...options,referrer:''}),null);
 assert.equal(r.readGameReturnContext(good,{...options,referrer:'https://evil.test/en/academy?topic=nodes'}),null);
 assert.equal(r.readGameReturnContext(good,{...options,game:'/game?lang=ko'}),null);
 assert.equal(r.readGameReturnContext({...good,createdAt:now-60001},{...options,maxAge:30*60*1000})?.from,good.from);
});

test('active game rejects forged state messages but accepts only boolean activity from its own player',async()=>{
 const r=await runtime(),source={};const event={source,origin:'https://osey.app',data:{type:'osey-game-state',language:'ko',active:true}};
 assert.deepEqual(r.readPlayerMessage(event,source,event.origin),event.data);
 assert.equal(r.readPlayerMessage({...event,data:{...event.data,active:'true'}},source,event.origin),null);
 assert.equal(r.readPlayerMessage({...event,source:{}},source,event.origin),null);
 assert.deepEqual(r.readPlayerMessage({...event,data:{type:'osey-game-exit-request',language:'ko',target:'academy'}},source,event.origin),{type:'osey-game-exit-request',language:'ko',target:'academy'});
 assert.equal(r.readPlayerMessage({...event,data:{type:'osey-game-exit-request',language:'ko',target:'https://evil.test'}},source,event.origin),null);
});

test('only an unfinished round asks before leaving, pauses once and keeps its current document',async()=>{
 const r=await runtime();assert.equal(typeof r.createGameExitGuard,'function');const b=browser();let confirmed=0,paused=0,resumed=0;
 const g=r.createGameExitGuard(b.win,{confirm:()=>confirmed++,pause:()=>paused++,resume:()=>resumed++});
 g.setActive(true);assert.equal(b.history.length,3);assert.equal(b.win.history.state.keep,'existing-game-state');
 g.request({kind:'href',href:'/academy'});g.request({kind:'href',href:'/academy'});
 assert.equal(confirmed,1);assert.equal(paused,1);assert.deepEqual(b.assigned,[]);
 g.keep();assert.equal(resumed,1);assert.equal(b.index,2);assert.equal(b.history.length,3);
 g.request({kind:'href',href:'/academy'});g.leave();b.flush();assert.deepEqual(b.assigned,['/academy']);assert.equal(b.index,1);
});

test('browser Back on an active round keeps a single guard and confirmed Back reaches the source in one action',async()=>{
 const r=await runtime(),b=browser();let confirmations=0;
 const g=r.createGameExitGuard(b.win,{confirm:()=>confirmations++,pause:()=>{},resume:()=>{}});g.setActive(true);
 b.win.history.back();b.flush();assert.equal(confirmations,1);assert.equal(b.index,2);assert.equal(b.history.length,3);
 g.keep();b.win.history.back();b.flush();assert.equal(confirmations,2);assert.equal(b.index,2);assert.equal(b.history.length,3);
 g.leave();b.flush();assert.equal(b.index,0);
});

test('completed rounds remove their guard so browser Back never needs an extra press',async()=>{
 const r=await runtime(),b=browser();let confirmations=0;
 const g=r.createGameExitGuard(b.win,{confirm:()=>confirmations++,pause:()=>{},resume:()=>{}});g.setActive(true);g.setActive(false);b.flush();
 assert.equal(b.index,1);assert.equal(b.listenerCount('beforeunload'),0);b.win.history.back();b.flush();assert.equal(b.index,0);assert.equal(confirmations,0);
});

test('unload protection is active only for an unfinished round and permits a confirmed departure',async()=>{
 const r=await runtime(),b=browser();const g=r.createGameExitGuard(b.win,{confirm:()=>{},pause:()=>{},resume:()=>{}});let prevented=0;
 const event={preventDefault:()=>prevented++,returnValue:undefined as unknown};g.setActive(true);b.emit('beforeunload',event);assert.equal(prevented,1);assert.equal(event.returnValue,'');
 g.request({kind:'href',href:'/'});g.leave();b.flush();b.emit('beforeunload',event);assert.equal(prevented,1);
});


test('a direct game never invents an earlier page after leaving and returning through BFCache',async()=>{
 const r=await runtime(),b=browser(true);let prompts=0;
 const g=r.createGameExitGuard(b.win,{confirm:()=>prompts++,pause:()=>{},resume:()=>{}});g.setActive(true);
 assert.equal(b.history.length,1);g.request({kind:'href',href:'/'});g.leave();
 b.win.history.pushState({home:true},'','/');b.win.history.back();b.flush();b.emit('pageshow',{persisted:true});
 assert.equal(b.index,0);assert.equal(b.history.length,2);assert.equal(prompts,1);
 const reloaded=r.createGameExitGuard(b.win,{confirm:()=>{},pause:()=>{},resume:()=>{}});reloaded.setActive(true);assert.equal(b.index,0);assert.equal(b.history.length,2);
});
