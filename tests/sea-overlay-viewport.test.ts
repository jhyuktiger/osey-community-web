import test from 'node:test';
import assert from 'node:assert/strict';
import {bindOverlayViewport} from '../public/sea/overlay-viewport.js';
class Events {
 listeners=new Map<string,Set<()=>void>>();
 addEventListener(name:string,fn:()=>void){if(!this.listeners.has(name))this.listeners.set(name,new Set());this.listeners.get(name)!.add(fn);}
 removeEventListener(name:string,fn:()=>void){this.listeners.get(name)?.delete(fn);}
 emit(name:string){for(const fn of [...this.listeners.get(name)??[]])fn();}
}
function fixture(viewport:any={}){
 const win=Object.assign(new Events(),{innerHeight:844,visualViewport:viewport}),values=new Map<string,string>(),priorities=new Map<string,string>();
 const root={style:{setProperty(name:string,value:string,priority=''){values.set(name,value);priorities.set(name,priority);},getPropertyValue(name:string){return values.get(name)||'';},getPropertyPriority(name:string){return priorities.get(name)||'';},removeProperty(name:string){const previous=values.get(name)||'';values.delete(name);priorities.delete(name);return previous;}}};
 return{win,root,values,priorities};
}
test('keyboard visual viewport resize and scrolling update modal geometry without resizing the world or layout viewport',()=>{
 const viewport=Object.assign(new Events(),{height:844,offsetTop:0}),f=fixture(viewport),binding=bindOverlayViewport({root:f.root as any,window:f.win as any});
 assert.equal(f.values.get('--sea-overlay-height'),'844px');assert.equal(f.values.get('--sea-overlay-top'),'0px');
 viewport.height=386.5;viewport.offsetTop=57.25;viewport.emit('resize');assert.equal(f.win.innerHeight,844);assert.equal(f.values.get('--sea-overlay-height'),'386.5px');assert.equal(f.values.get('--sea-overlay-top'),'57.25px');
 viewport.offsetTop=112;viewport.emit('scroll');assert.equal(f.values.get('--sea-overlay-top'),'112px');assert.equal(f.values.has('height'),false);binding.destroy();
});
test('missing and invalid viewport values use finite layout height and never emit NaN, Infinity or a negative top',()=>{
 const viewport=Object.assign(new Events(),{height:NaN,offsetTop:-30}),f=fixture(viewport),binding=bindOverlayViewport({root:f.root as any,window:f.win as any});
 assert.equal(f.values.get('--sea-overlay-height'),'844px');assert.equal(f.values.get('--sea-overlay-top'),'0px');
 for(const value of [0,-1,Infinity,NaN]){viewport.height=value;viewport.offsetTop=Infinity;viewport.emit('resize');assert.equal(f.values.get('--sea-overlay-height'),'844px');assert.equal(f.values.get('--sea-overlay-top'),'0px');}
 f.win.innerHeight=600;f.win.emit('resize');assert.equal(f.values.get('--sea-overlay-height'),'600px');binding.destroy();
 const fallback=fixture(undefined),plain=bindOverlayViewport({root:fallback.root as any,window:fallback.win as any,viewport:null});assert.equal(fallback.values.get('--sea-overlay-height'),'844px');plain.destroy();
});
test('destruction removes listeners and owned variables while preserving earlier or later unrelated inline styles',()=>{
 const viewport=Object.assign(new Events(),{height:500,offsetTop:10}),f=fixture(viewport);f.root.style.setProperty('--sea-overlay-top','8px','important');f.root.style.setProperty('--unrelated','keep');
 const binding=bindOverlayViewport({root:f.root as any,window:f.win as any});binding.destroy();binding.destroy();
 assert.equal(f.values.has('--sea-overlay-height'),false);assert.equal(f.values.get('--sea-overlay-top'),'8px');assert.equal(f.priorities.get('--sea-overlay-top'),'important');assert.equal(f.values.get('--unrelated'),'keep');
 for(const listeners of [...f.win.listeners.values(),...viewport.listeners.values()])assert.equal(listeners.size,0);
 viewport.height=300;viewport.emit('resize');f.win.emit('resize');assert.equal(f.values.has('--sea-overlay-height'),false);
 const second=bindOverlayViewport({root:f.root as any,window:f.win as any});f.root.style.setProperty('--sea-overlay-height','777px');second.destroy();assert.equal(f.values.get('--sea-overlay-height'),'777px','a later owner is not erased');
});
