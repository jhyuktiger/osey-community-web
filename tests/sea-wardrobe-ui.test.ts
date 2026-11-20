import test from 'node:test';
import assert from 'node:assert/strict';
import { renderWardrobe,readWardrobeState } from '../public/sea/wardrobe.js';

class Element{
  children:Element[]=[];parent:Element|null=null;tag:string;id='';className='';type='';textContent='';innerHTML='';disabled=false;
  dataset:Record<string,string>={};attributes:Record<string,string>={};listeners:Record<string,()=>void>={};ownerDocument:any;
  constructor(tag:string,doc:any){this.tag=tag;this.ownerDocument=doc;}
  append(...children:Element[]){for(const child of children){child.parent=this;this.children.push(child);}}
  replaceChildren(...children:Element[]){if(this.contains(this.ownerDocument.activeElement))this.ownerDocument.activeElement=this.ownerDocument.body;for(const child of this.children)child.parent=null;this.children=[];this.append(...children);}
  setAttribute(key:string,value:string){this.attributes[key]=value;}addEventListener(type:string,fn:()=>void){this.listeners[type]=fn;}
  contains(node:Element|null):boolean{return Boolean(node&&(node===this||this.children.some(child=>child.contains(node))));}
  closest(){let current:Element|null=this;while(current){if(current.dataset.wardrobeItem)return current;current=current.parent;}return null;}
  querySelector(selector:string):Element|null{const id=selector.match(/data-wardrobe-item="([^"]+)"/)?.[1];if(id){const row=this.all().find(node=>node.dataset.wardrobeItem===id);return row?.all().find(node=>node.tag==='button')??null;}return null;}
  focus(){this.ownerDocument.activeElement=this;}
  click(){if(!this.disabled)this.listeners.click?.();}
  all():Element[]{return [this,...this.children.flatMap(child=>child.all())];}
  get text():string{return this.textContent+' '+this.children.map(child=>child.text).join(' ');}
}
function fixture(){const doc:any={createElement:(tag:string)=>new Element(tag,doc)};doc.body=new Element('body',doc);doc.activeElement=doc.body;const container=new Element('div',doc);doc.body.append(container);return {doc,container,button:(slot:string)=>container.all().find(node=>node.id==='sea-wardrobe-'+slot)!};}

test('locked keepsakes explain their exact conditions and never invoke equipment requests',()=>{
  const f=fixture(),requests:any[]=[];renderWardrobe(f.container as any,null,{onEquip:(slot,itemId)=>requests.push({slot,itemId})});
  assert.match(f.container.text,/썰매를 한 번 완주/);assert.match(f.container.text,/물수제비 20m/);assert.match(f.container.text,/종이배를 한 번/);
  for(const slot of ['hat','trail','boat']){assert.equal(f.button(slot).disabled,true);f.button(slot).click();}
  assert.deepEqual(requests,[]);
});

test('explicit wear and remove actions use slot IDs, retain keyboard focus, and block busy double submits',()=>{
  const f=fixture(),requests:any[]=[];const state=readWardrobeState({unlocked:['beach-bucket-hat'],equipped:{hat:null}}),onEquip=(slot:string,itemId:string|null)=>requests.push({slot,itemId});
  renderWardrobe(f.container as any,state,{onEquip});f.button('hat').focus();f.button('hat').click();
  assert.deepEqual(requests,[{slot:'hat',itemId:'beach-bucket-hat'}]);
  renderWardrobe(f.container as any,state,{onEquip,busy:true});assert.equal(f.button('hat').attributes['aria-disabled'],'true');f.button('hat').click();assert.equal(requests.length,1);
  renderWardrobe(f.container as any,{...state,equipped:{hat:'beach-bucket-hat'}},{onEquip});
  assert.equal(f.doc.activeElement,f.button('hat'));assert.equal(f.button('hat').attributes['aria-pressed'],'true');assert.equal(f.button('hat').textContent,'벗기');f.button('hat').click();
  assert.deepEqual(requests.at(-1),{slot:'hat',itemId:null});
});

test('untrusted inventory fields cannot add rows, unlock an unknown item, or inject error markup',()=>{
  const f=fixture();renderWardrobe(f.container as any,{unlocked:['unknown'],equipped:{hat:'paper-boat-stars'},privateText:'hidden'},{error:'<img src=x onerror=alert(1)>'});
  assert.equal(f.container.all().filter(node=>node.dataset.wardrobeItem).length,3);assert.equal(f.button('hat').disabled,true);assert.equal(f.container.text.includes('hidden'),false);
  const status=f.container.all().find(node=>node.attributes.role==='status')!;assert.equal(status.textContent,'<img src=x onerror=alert(1)>');assert.equal(status.innerHTML,'');
});
