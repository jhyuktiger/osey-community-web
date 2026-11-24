import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
const source=readFileSync(new URL('../public/sea/app.js',import.meta.url),'utf8');
function extract(name:string){const match=new RegExp('(?:async )?function '+name+'\\(').exec(source);assert.ok(match,`function ${name} exists`);const rest=source.slice(match.index),next=/\n(?:async )?function /.exec(rest.slice(1));return next?rest.slice(0,next.index+1):rest;}
function base(){return {ready:true,destroyed:false,document:{hidden:false},worldControlsLocked:()=>false,chatPopover:{hidden:true},emotePopover:{hidden:true},stargazing:false,eveningView:null,avatarAction:'idle',root:{dataset:{} as any},pendingMeet:null,pendingReply:null,pendingSkipping:null,pendingSledChallenge:null};}
test('return summary yields to every game, overlay, incoming invitation and background lock',()=>{
 const ctx=createContext(base());runInContext(extract('returnSummaryBlocked'),ctx);assert.equal(ctx.returnSummaryBlocked(),false);
 const mutations=[{ready:false},{destroyed:true},{document:{hidden:true}},{worldControlsLocked:()=>true},{chatPopover:{hidden:false}},{emotePopover:{hidden:false}},{stargazing:true},{eveningView:{}},{avatarAction:'jump'},...['starting','active','finishing'].map(mining=>({root:{dataset:{mining}}})),...['pendingMeet','pendingReply','pendingSkipping','pendingSledChallenge'].map(key=>({[key]:'token'}))];
 for(const changed of mutations){Object.assign(ctx,base(),changed);assert.equal(ctx.returnSummaryBlocked(),true,JSON.stringify(changed));}
});
test('return card actions consume once and use a visible persistent opener without acknowledging news',()=>{
 const calls:any[]=[],menu={id:'menu'},fleet={id:'fleet'};let visible=true;
 const ctx=createContext({returnSummary:{getState:()=>({visible,actions:[{action:'boat-replies'},{action:'sled-inbox'},{action:'sled-records'}]})},returnSummaryBlocked:()=>false,dismissReturnSummary:()=>{visible=false;calls.push('dismiss');},$:(s:string)=>s==='#sea-mobile-menu'?menu:fleet,openPanel:(...a:any[])=>calls.push(['panel',...a]),openSledInbox:(...a:any[])=>calls.push(['inbox',...a]),openSledRecords:(...a:any[])=>calls.push(['records',...a])});
 runInContext(extract('openReturnSummaryAction'),ctx);
 for(const action of ['boat-replies','sled-inbox','sled-records']){visible=true;calls.length=0;ctx.openReturnSummaryAction(action);assert.equal(calls[0],'dismiss');assert.equal(calls.length,2);const routed=calls[1];assert.equal(routed.at(-1),action==='boat-replies'?fleet:menu);ctx.openReturnSummaryAction(action);assert.equal(calls.length,2,'closed card cannot act twice');}
 visible=true;calls.length=0;ctx.openReturnSummaryAction('unknown');assert.equal(calls.length,0);
});
test('late reply notice cannot change return news after another room, actor or newer request',async()=>{
 for(const invalidate of [(c:any)=>c.roomId='other',(c:any)=>c.me={id:'other'},(c:any)=>c.replyNoticeRevision++,(c:any)=>c.destroyed=true]){
  let resolve!:(v:any)=>void;const changes:any[]=[];
  const ctx=createContext({roomId:'room',me:{id:'me'},destroyed:false,replyNoticeRevision:0,api:()=>new Promise(r=>resolve=r),roomPath:()=>'/boats',unreadReplyCount:0,returnSummary:{update:(v:any)=>changes.push(v)},refreshReturnSummary:()=>changes.push('render'),$ :()=>({setAttribute(){}}),sheetBody:{querySelector:()=>null},replyInboxLabel:()=>''});
  runInContext(extract('refreshReplyNotice'),ctx);const work=ctx.refreshReplyNotice();invalidate(ctx);resolve({threads:[{role:'owner',status:'answered',unread:true}]});await work;assert.deepEqual(changes,[]);
 }
});
test('reply failure settles unknown news without erasing a previously confirmed count',async()=>{
 const updates:any[]=[],nodes:any={};let fail=false;
 const ctx=createContext({roomId:'room',me:{id:'me'},destroyed:false,replyNoticeRevision:0,replyNoticeStatus:'pending',unreadReplyCount:0,api:async()=>{if(fail)throw Error('offline');return{threads:[{role:'owner',status:'answered',unread:true}]};},roomPath:()=>'/boats',returnSummary:{update:(v:any)=>updates.push(v)},refreshReturnSummary(){},$ :()=>({setAttribute(){}}),sheetBody:{querySelector:()=>null},replyInboxLabel:()=>''});
 runInContext(extract('refreshReplyNotice'),ctx);fail=true;await ctx.refreshReplyNotice();assert.equal(updates.at(-1).replies.status,'unavailable');fail=false;await ctx.refreshReplyNotice();assert.deepEqual(structuredClone(updates.at(-1)),{replies:{status:'ready',count:1}});fail=true;await ctx.refreshReplyNotice();assert.equal(ctx.unreadReplyCount,1);assert.equal(updates.at(-1).replies.status,'ready');
});

test('initial connection guidance suppression does not consume returning news before its first snapshot',()=>{
 let dismissed=0;const ctx=createContext({dockGuidance:{suppress(){}},refreshDockGuidance(){},dismissReturnSummary:()=>dismissed++});runInContext(extract('suppressDockGuidance'),ctx);ctx.suppressDockGuidance();assert.equal(dismissed,0);
});

test('a malformed reply payload is unavailable rather than a confirmed empty inbox',async()=>{
 const updates:any[]=[];const ctx=createContext({roomId:'room',me:{id:'me'},destroyed:false,replyNoticeRevision:0,replyNoticeStatus:'pending',unreadReplyCount:0,api:async()=>({threads:null}),roomPath:()=>'/boats',returnSummary:{update:(v:any)=>updates.push(v)},refreshReturnSummary(){}});runInContext(extract('refreshReplyNotice'),ctx);await ctx.refreshReplyNotice();assert.equal(updates.at(-1).replies.status,'unavailable');
});

test('malformed reply rows cannot claim confirmed zero or turn a string flag into unread news',async()=>{
 for(const threads of [[{}],[{role:'owner',status:'answered',unread:'false'}],[{role:'owner',status:'answered'}],[{role:'recipient',status:'answered',unread:true}]]){
  const updates:any[]=[];const ctx=createContext({roomId:'room',me:{id:'me'},destroyed:false,replyNoticeRevision:0,replyNoticeStatus:'pending',unreadReplyCount:0,api:async()=>({threads}),roomPath:()=>'/boats',returnSummary:{update:(v:any)=>updates.push(v)},refreshReturnSummary(){},$ :()=>({setAttribute(){}}),sheetBody:{querySelector:()=>null}});runInContext(extract('refreshReplyNotice'),ctx);await ctx.refreshReplyNotice();assert.equal(updates.at(-1).replies.status,'unavailable');
 }
});
test('live news preserves keyboard focus when the records action is replaced',()=>{
 const records:any={dataset:{returnAction:'sled-records'},hidden:false},result:any={dataset:{returnAction:'sled-inbox'},hidden:true,focus(){ctx.document.activeElement=this;}},close:any={focus(){ctx.document.activeElement=this;}};
 const card:any={hidden:false,contains:(n:any)=>n===records||n===result,querySelectorAll:()=>[records,result],querySelector:(s:string)=>s.includes('data-return-action')?result:close};
 const ctx=createContext({document:{activeElement:records},returnSummary:{getState:()=>({visible:true,title:'title',message:'news',actions:[{action:'sled-inbox',label:'result'}]})},returnSummaryBlocked:()=>false,$:(s:string)=>s==='#sea-return-summary'?card:{}});runInContext(extract('refreshReturnSummary'),ctx);ctx.refreshReturnSummary();assert.equal(records.hidden,true);assert.equal(ctx.document.activeElement,result);
});
test('the desktop keyboard expression opener consumes returning news before opening its popover',()=>{
 let dismissed=0,toggled=0;const ctx=createContext({ready:true,panel:null,exitOpen:()=>false,skippingOpen:()=>false,root:{dataset:{}},stargazing:false,document:{hidden:false},destroyed:false,compactHud:{matches:false},dismissReturnSummary:()=>dismissed++,suppressDockGuidance(){},closeCameraMenu(){},closeChatMenu(){},refreshEmoteState(){},stopWalking(){},emoteMenu:{toggle:()=>{toggled++;return true;}}});runInContext(extract('toggleEmoteMenu'),ctx);assert.equal(ctx.toggleEmoteMenu(),true);assert.equal(dismissed,1);assert.equal(toggled,1);
});
