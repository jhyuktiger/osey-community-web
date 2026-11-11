import test from 'node:test';
import assert from 'node:assert/strict';
import {createSeaExitGuard,SEA_HOME_URL} from '../public/sea/exit-guard.js';
class Node {
 tagName:string;children:Node[]=[];parentNode:Node|null=null;ownerDocument:any;attributes=new Map<string,string>();listeners=new Map<string,Set<(event:any)=>void>>();className='';textContent='';hidden=false;disabled=false;tabIndex=0;isConnected=true;
 constructor(tag:string,doc:any){this.tagName=tag.toUpperCase();this.ownerDocument=doc;}
 setAttribute(name:string,value:string){this.attributes.set(name,value);}getAttribute(name:string){return this.attributes.get(name)??null;}hasAttribute(name:string){return this.attributes.has(name);}
 append(...nodes:Node[]){for(const node of nodes){node.parentNode=this;this.children.push(node);}}
 remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(node=>node!==this);this.parentNode=null;this.isConnected=false;}
 contains(node:Node):boolean {return node===this||this.children.some(child=>child.contains(node));}
 closest(selector:string):Node|null {if(selector==='a[data-sea-home]'&&this.tagName==='A'&&this.hasAttribute('data-sea-home'))return this;return this.parentNode?.closest(selector)??null;}
 focus(){this.ownerDocument.activeElement=this;}
 addEventListener(name:string,fn:(event:any)=>void){if(!this.listeners.has(name))this.listeners.set(name,new Set());this.listeners.get(name)!.add(fn);}removeEventListener(name:string,fn:(event:any)=>void){this.listeners.get(name)?.delete(fn);}
 emit(name:string,extra:any={}){let prevented=false,stopped=false;const event={target:this,button:0,key:'',shiftKey:false,ctrlKey:false,metaKey:false,altKey:false,defaultPrevented:false,preventDefault(){prevented=true;this.defaultPrevented=true;},stopPropagation(){stopped=true;},stopImmediatePropagation(){stopped=true;},...extra};for(const fn of [...this.listeners.get(name)??[]])fn(event);return{event,get prevented(){return prevented;},get stopped(){return stopped;}};}
 find(className:string):Node|undefined {if(this.className.split(' ').includes(className))return this;for(const child of this.children){const found=child.find(className);if(found)return found;}}
}
function fixture(options:any={}){
 const doc:any=new Node('document',null);doc.ownerDocument=doc;doc.createElement=(tag:string)=>new Node(tag,doc);doc.activeElement=null;const mount=new Node('main',doc),link=new Node('a',doc),child=new Node('img',doc);link.setAttribute('data-sea-home','');link.setAttribute('href','https://example.invalid/');link.append(child);mount.append(link);link.focus();
 const navigated:string[]=[],opened:string[]=[],closed:any[]=[];
 const guard=createSeaExitGuard({document:doc,mount:mount as any,onConfirmNavigate:(url:string)=>navigated.push(url),onOpen:()=>{opened.push('open');},onClose:(value:any)=>closed.push(value),...options});
 return{doc,mount,link,child,guard,navigated,opened,closed,cover:()=>mount.find('sea-exit-cover')!,stay:()=>mount.find('sea-exit-stay')!,confirm:()=>mount.find('sea-exit-confirm')!};
}
test('only a marked home link with ordinary left or keyboard activation opens the exit confirmation',()=>{
 const f=fixture();try{
  const other=new Node('a',f.doc);assert.equal(f.doc.emit('click',{target:other}).prevented,false);
  for(const extra of [{button:1},{ctrlKey:true},{metaKey:true},{shiftKey:true},{altKey:true}])assert.equal(f.doc.emit('click',{target:f.child,...extra}).prevented,false);
  f.link.setAttribute('target','_blank');assert.equal(f.doc.emit('click',{target:f.child}).prevented,false);f.link.setAttribute('target','_self');
  const click=f.doc.emit('click',{target:f.child,detail:0});assert.equal(click.prevented,true);assert.equal(f.guard.isOpen(),true);assert.deepEqual(f.navigated,[]);assert.deepEqual(f.opened,['open']);assert.equal(f.doc.activeElement,f.stay());
  f.doc.emit('click',{target:f.child});assert.deepEqual(f.opened,['open']);assert.equal(f.cover().hidden,false);
 }finally{f.guard.destroy();}
});
test('confirmation navigates once to the fixed OSEY URL regardless of the link href',()=>{
 const f=fixture();try{
  f.guard.open(f.link as any);f.confirm().emit('click');f.confirm().emit('click');assert.deepEqual(f.navigated,['https://osey.app/']);assert.equal(SEA_HOME_URL,'https://osey.app/');assert.equal(f.guard.isOpen(),false);assert.equal(f.closed.length,1);assert.equal(f.closed[0].reason,'confirm');
 }finally{f.guard.destroy();}
});
test('stay, Escape and backdrop cancel restore focus while a click inside the dialog does not cancel',()=>{
 const f=fixture();try{
  f.guard.open(f.link as any);const dialog=f.mount.find('sea-exit-dialog')!;f.cover().emit('click',{target:dialog});assert.equal(f.guard.isOpen(),true);
  f.stay().emit('click');assert.equal(f.guard.isOpen(),false);assert.equal(f.doc.activeElement,f.link);
  f.guard.open(f.link as any);const escape=f.doc.emit('keydown',{key:'Escape',target:f.stay()});assert.equal(escape.prevented,true);assert.equal(escape.stopped,true);assert.equal(f.guard.isOpen(),false);assert.equal(f.doc.activeElement,f.link);
  f.guard.open(f.link as any);f.cover().emit('click');assert.equal(f.guard.isOpen(),false);assert.equal(f.navigated.length,0);
 }finally{f.guard.destroy();}
});
test('Tab stays inside the dialog and movement keys cannot reach beach controls',()=>{
 const f=fixture();try{
  f.guard.open(f.link as any);const shift=f.doc.emit('keydown',{key:'Tab',shiftKey:true,target:f.stay()});assert.equal(shift.prevented,true);assert.equal(f.doc.activeElement,f.confirm());
  f.doc.emit('keydown',{key:'Tab',target:f.confirm()});assert.equal(f.doc.activeElement,f.stay());
  const move=f.doc.emit('keydown',{key:'w',target:f.stay()});assert.equal(move.stopped,true);assert.equal(move.prevented,false,'ordinary button activation defaults remain available');
  f.link.focus();f.doc.emit('focusin',{target:f.link});assert.equal(f.doc.activeElement,f.stay());
 }finally{f.guard.destroy();}
});
test('canClose protects an active confirmation and destruction removes every owned listener and node',()=>{
 const f=fixture({canClose:()=>false});f.guard.open(f.link as any);f.doc.emit('keydown',{key:'Escape',target:f.stay()});assert.equal(f.guard.isOpen(),true);f.confirm().emit('click');assert.equal(f.navigated.length,0);
 f.guard.destroy();assert.equal(f.guard.isOpen(),false);assert.equal(f.mount.find('sea-exit-cover'),undefined);
 for(const listeners of f.doc.listeners.values())assert.equal(listeners.size,0);
 assert.equal(f.doc.emit('click',{target:f.link}).prevented,false);assert.equal(f.guard.open(f.link as any),false);
});
test('a mobile home choice intercepts the brand click before the existing confirmation',()=>{
 let compact=true,choices=0;
 const f=fixture({onHomeRequest:()=>{if(!compact)return false;choices++;return true;}});
 try {
  assert.equal(f.doc.emit('click',{target:f.child}).prevented,true);
  assert.equal(choices,1);assert.equal(f.guard.isOpen(),false);assert.deepEqual(f.navigated,[]);
  f.guard.open(f.link as any);assert.equal(f.guard.isOpen(),true);
  f.stay().emit('click');assert.deepEqual(f.navigated,[]);
  compact=false;f.doc.emit('click',{target:f.child});assert.equal(f.guard.isOpen(),true);
 } finally {f.guard.destroy();}
});
