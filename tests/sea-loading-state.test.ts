import test from 'node:test';import assert from 'node:assert/strict';
// @ts-expect-error Standalone browser module is exercised directly in Node.
import {setSeaLoading} from '../public/sea/loading-state.js';
test('loading follows completed preparation phases, rejects stale regression and stops on failure',()=>{
 const attrs=new Map<string,string>([['aria-valuenow','0']]),props=new Map<string,string>(),scene={dataset:{} as Record<string,string>,style:{setProperty:(k:string,v:string)=>props.set(k,v)},getAttribute:(k:string)=>attrs.get(k),setAttribute:(k:string,v:string)=>attrs.set(k,v),removeAttribute:(k:string)=>attrs.delete(k)},detail={textContent:''};
 const root={querySelector:(s:string)=>s==='#sea-loading-scene'?scene:detail};
 assert.equal(setSeaLoading(root,'connect'),true);assert.equal(attrs.get('aria-valuenow'),'1');
 setSeaLoading(root,'avatars');assert.equal(props.get('--loading-fill'),'0.5');assert.ok(detail.textContent.includes('캐릭터'));
 assert.equal(setSeaLoading(root,'connect'),false);assert.equal(attrs.get('aria-valuenow'),'2');
 setSeaLoading(root,'error');assert.equal(scene.dataset.state,'error');assert.equal(attrs.has('aria-valuenow'),false);
 assert.equal(setSeaLoading(root,'world'),false);
});
