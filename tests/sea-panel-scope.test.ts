import test from 'node:test';
import assert from 'node:assert/strict';
import {createPanelScope} from '../public/sea/panel-scope.js';

function deferred<T>() {
  let resolve!:(value:T)=>void,reject!:(error:Error)=>void;
  const promise=new Promise<T>((yes,no)=>{resolve=yes;reject=no;});
  return {promise,resolve,reject};
}

test('a delayed invitation copy failure cannot write into a newly opened profile',async()=>{
 const scope=createPanelScope(),copy=deferred<void>();
 const state={surface:'invite',inlineError:'',saving:false};scope.advance('invite');
 const isCurrent=scope.capture();
 const operation=copy.promise.catch(error=>{if(isCurrent())state.inlineError=error.message;});
 scope.advance(null);state.surface='profile';scope.advance('profile');
 copy.reject(Error('Synthetic clipboard failure'));await operation;
 assert.equal(state.surface,'profile');assert.equal(state.inlineError,'');
});

test('delete completion still updates data but cannot reopen fleet or clear a later operation after leaving',async()=>{
 const scope=createPanelScope(),remove=deferred<void>(),records=new Set(['boat-1']);
 const state={surface:'boat' as string|null,saving:true};scope.advance('boat','boat-1');const isCurrent=scope.capture();
 const operation=(async()=>{
  try{await remove.promise;records.delete('boat-1');if(isCurrent()){state.surface='fleet';scope.advance('fleet');}}
  finally{if(isCurrent())state.saving=false;}
 })();
 // The server push removes the boat and shows fleet before HTTP settles.
 records.delete('boat-1');state.surface='fleet';scope.advance('fleet');
 state.surface=null;scope.advance(null);state.surface='game';state.saving=true;
 remove.resolve();await operation;
 assert.equal(records.has('boat-1'),false);assert.equal(state.surface,'game');assert.equal(state.saving,true);
});

test('reopening the same surface and identifier invalidates the previous generation',()=>{
 const scope=createPanelScope();scope.advance('boat','same-boat');const original=scope.capture();
 assert.equal(original(),true);scope.advance('boat','same-boat');assert.equal(original(),false);
 const reopened=scope.capture();assert.equal(reopened(),true);scope.advance(null);assert.equal(reopened(),false);
 assert.equal(scope.capture()(),false,'closed surfaces never own UI work');
});

test('unrelated data updates do not invalidate an operation that still owns its panel',async()=>{
 const scope=createPanelScope(),saved=deferred<number>();scope.advance('recovery');const isCurrent=scope.capture();
 const state={saving:true,message:'',count:0};
 const operation=(async()=>{try{state.count=await saved.promise;if(isCurrent())state.message='ready';}finally{if(isCurrent())state.saving=false;}})();
 state.count=4;saved.resolve(5);await operation;
 assert.deepEqual(state,{saving:false,message:'ready',count:5});
});
