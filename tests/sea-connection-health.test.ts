import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Browser module has no build step.
import { createConnectionWatchdog, createSocialVisibility } from '../public/sea/connection-health.js';

test('silent half-open sockets expire once; valid traffic and pongs extend the deadline',()=>{
 let time=0;const health=createConnectionWatchdog({now:()=>time});const sent:string[]=[];
 const ws={readyState:1,bufferedAmount:0,send:(v:string)=>sent.push(v)};
 health.reset();assert.equal(health.tick(ws),'alive');assert.deepEqual(sent,['{"type":"ping"}']);
 time=5000;health.tick(ws);assert.equal(sent.length,2);
 time=14000;health.heard();time=20000;assert.equal(health.tick(ws),'alive');
 time=29001;assert.equal(health.tick(ws),'timeout');assert.equal(health.tick(ws),'expired');
 health.reset();assert.equal(health.tick(ws),'alive','a reconnect receives a fresh deadline');
});
test('backpressure has a grace period, recovers when drained and never piles up pings',()=>{
 let time=0;let sent=0;const health=createConnectionWatchdog({now:()=>time});
 const ws={readyState:1,bufferedAmount:70000,send:()=>sent++};health.reset();
 assert.equal(health.tick(ws),'alive');time=4900;health.heard();assert.equal(health.tick(ws),'alive');assert.equal(sent,0);
 ws.bufferedAmount=0;health.tick(ws);assert.equal(sent,1);ws.bufferedAmount=70000;time=5000;health.tick(ws);
 time=10001;assert.equal(health.tick(ws),'backpressure');
});
test('closed and throwing sockets fail without throwing to the animation loop',()=>{
 const health=createConnectionWatchdog();health.reset();assert.equal(health.tick({readyState:3}),'closed');
 health.reset();assert.equal(health.tick({readyState:1,send(){throw Error('gone');}}),'closed');
});
const a='a'.repeat(64),b='b'.repeat(64);
test('personal hiding removes greetings and gestures but preserves movement, seats and collision identity',()=>{
 const visibility=createSocialVisibility([a,'invalid',a]);assert.equal(visibility.isHidden(a),true);
 const moving={id:a,nickname:'A',x:1,z:2,rotation:1,moving:true,action:'jump',actionProgress:.4};
 assert.deepEqual(visibility.present(moving),{...moving,nickname:'숨긴 여행자'});
 const dance={...moving,action:'emote',emote:'dance',actionId:'instance',actionProgress:.5};
 const result=visibility.present(dance);assert.equal(result.action,undefined);assert.equal(result.emote,undefined);assert.equal(result.id,a);assert.equal(result.x,1);assert.equal(dance.action,'emote');
 const seated={...moving,action:'sit',seatId:'west-left',seatLeaving:true};assert.equal(visibility.present(seated).seatId,'west-left');
 assert.deepEqual(visibility.present({...moving,id:b}),{...moving,id:b});visibility.toggle(a);assert.deepEqual(visibility.ids(),[]);
});
test('local hidden list is bounded, validated and independent of passed arrays',()=>{
 const initial=[a];const visibility=createSocialVisibility(initial);initial.push(b);assert.equal(visibility.isHidden(b),false);
 assert.equal(visibility.toggle('bad'),false);for(let i=0;i<65;i++)visibility.toggle(i.toString(16).padStart(64,'0'));
 assert.equal(visibility.ids().length,50);assert.equal(visibility.isHidden(a),false);
});
