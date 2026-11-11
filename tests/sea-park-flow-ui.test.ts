import test from 'node:test';
import assert from 'node:assert/strict';
let parkFlowStage:any,renderParkFlow:any;
try { ({parkFlowStage,renderParkFlow}=await import('../public/sea/park-flow.js')); } catch {}
test('the park explanation follows the actual educational work, relay, validation and connection phases',()=>{
 assert.equal(typeof parkFlowStage,'function');
 assert.equal(parkFlowStage({status:'starting'}),0);
 assert.equal(parkFlowStage({status:'active',phase:'work',progress:.3}),0);
 assert.equal(parkFlowStage({status:'active',phase:'found',progress:.8}),1);
 assert.equal(parkFlowStage({status:'active',phase:'validate',progress:.9}),2);
 assert.equal(parkFlowStage({status:'active',phase:'validate',progress:.99}),3);
 assert.equal(parkFlowStage({status:'finishing',progress:1}),3);
 assert.equal(parkFlowStage({status:'reward',available:true}),3);
 assert.equal(parkFlowStage({status:'idle',available:true}),null,'an old decoration does not imply a live successful block');
 assert.equal(parkFlowStage({status:'error',available:false}),null);
});
test('only one current step is exposed and cancellation clears it without noisy repeated mutations',()=>{
 assert.equal(typeof renderParkFlow,'function');
 const attrs=Array.from({length:4},()=>new Map<string,string>());let writes=0;
 const items=attrs.map(a=>({getAttribute:(k:string)=>a.get(k)??null,setAttribute:(k:string,v:string)=>{writes++;a.set(k,v);},removeAttribute:(k:string)=>{writes++;a.delete(k);}}));
 const element={querySelectorAll:()=>items};renderParkFlow(element,{status:'active',phase:'found',progress:.8});
 assert.deepEqual(attrs.map(a=>a.get('aria-current')??null),[null,'step',null,null]);const before=writes;renderParkFlow(element,{status:'active',phase:'found',progress:.81});assert.equal(writes,before);
 renderParkFlow(element,{status:'idle'});assert.ok(attrs.every(a=>!a.has('aria-current')));assert.doesNotThrow(()=>renderParkFlow(null,{status:'idle'}));
});
