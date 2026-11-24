import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {readSeaEntryIntent} from '../public/sea/entry-intent.js';
const app=readFileSync(new URL('../public/sea/app.js',import.meta.url),'utf8');
const start=app.indexOf('  const current = new URL(location.href);',app.indexOf('const arrival = resolveSeaArrival(')),end=app.indexOf("  history.replaceState(null, '', current);",start)+"  history.replaceState(null, '', current);".length;
const room='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',token='a'.repeat(64);
function clean(query:string,hash:string){const location=new URL('https://osey.example/sea'+query+hash),intent=readSeaEntryIntent(location);let href='';const ctx=createContext({URL,URLSearchParams,location,readSeaEntryIntent,roomId:room,history:{replaceState:(_:any,__:any,url:URL)=>href=url.href}});runInContext(app.slice(app.indexOf('const entryIntent ='),app.indexOf('let meetInvite =')),ctx);assert.ok(start>=0&&end>start);runInContext(app.slice(start,end),ctx);return new URL(href);}
test('rejected reply secrets are removed in every fragment order before accepted-room rewrite and reload',()=>{
 for(const query of ['','?room='+other,'?room='+room+'&room='+room])for(const hash of ['#reply='+token,'#utm=ok&reply='+token,'#utm=ok&%72eply='+token,'#utm=ok&reply='+token+'&reply='+token]){
  const current=clean(query,hash),reloaded=readSeaEntryIntent(current);assert.equal(reloaded.replyToken,null,query+hash.slice(0,20));assert.notEqual(reloaded.invitationKind,'reply');assert.ok(!current.href.includes(token));if(hash.includes('utm'))assert.equal(new URLSearchParams(current.hash.slice(1)).get('utm'),'ok');
 }
});
test('an accepted reply retains its fragment secret and existing invitation priority',()=>{const current=clean('?room='+room,'#utm=ok&reply='+token);assert.equal(readSeaEntryIntent(current).replyToken,token);assert.equal(new URLSearchParams(current.hash.slice(1)).get('utm'),'ok');});

test('only the selected initial purpose survives canonicalization and reload',()=>{const current=clean('?room='+room+'&sled='+'b'.repeat(32)+'&skip='+'c'.repeat(32),'#reply='+token);assert.equal(current.searchParams.has('sled'),false);assert.equal(current.searchParams.has('skip'),false);assert.equal(readSeaEntryIntent(current).invitationKind,'reply');const meet='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',meeting=clean('?room='+room+'&meet='+meet+'&sled='+'b'.repeat(32),'#utm=ok&reply='+token);assert.equal(meeting.hash,'#utm=ok');assert.equal(meeting.searchParams.has('sled'),false);assert.equal(readSeaEntryIntent(meeting).invitationKind,'meet');});
