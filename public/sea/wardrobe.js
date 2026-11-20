/** Permanent beach keepsakes. IDs and slot membership are shared with the room. */
export const WARDROBE_ITEMS = Object.freeze([
  Object.freeze({id:'beach-bucket-hat',slot:'hat',name:'모래빛 버킷햇',condition:'썰매를 한 번 완주하면 받아요.',detail:'햇살을 살짝 가리는 작은 모자',icon:'hat'}),
  Object.freeze({id:'shore-footprints',slot:'trail',name:'모래 발자국',condition:'물수제비 20m를 달성하면 받아요.',detail:'걸음 뒤에 잠깐 남는 발자국',icon:'trail'}),
  Object.freeze({id:'paper-boat-stars',slot:'boat',name:'별무늬 종이배',condition:'종이배를 한 번 띄우면 받아요.',detail:'내 종이배에 새기는 작은 별',icon:'boat'}),
]);
export const WARDROBE_SLOTS = Object.freeze(['hat','trail','boat']);
export function emptyWardrobeAppearance(){return {hat:null,trail:null,boat:null};}
export function wardrobeItem(id){return WARDROBE_ITEMS.find(item=>item.id===id);}
export function readWardrobeAppearance(value){
  const appearance=emptyWardrobeAppearance();
  if(!value||typeof value!=='object'||Array.isArray(value))return appearance;
  for(const slot of WARDROBE_SLOTS)if(wardrobeItem(value[slot])?.slot===slot)appearance[slot]=value[slot];
  return appearance;
}
export function readWardrobeState(value){
  const unlocked=WARDROBE_ITEMS.filter(item=>Array.isArray(value?.unlocked)&&value.unlocked.includes(item.id)).map(item=>item.id);
  const equipped=readWardrobeAppearance(value?.equipped);
  for(const slot of WARDROBE_SLOTS)if(!unlocked.includes(equipped[slot]))equipped[slot]=null;
  return {unlocked,equipped};
}

const icons={
  hat:'<path d="M7 11 8.7 6h6.6L17 11M5 12c0 2.3 14 2.3 14 0l-2-1H7l-2 1Z"/><path d="M8 9.5h8"/>',
  trail:'<ellipse cx="8" cy="14" rx="2.2" ry="3.2" transform="rotate(-18 8 14)"/><ellipse cx="15.5" cy="9.5" rx="2.2" ry="3.2" transform="rotate(18 15.5 9.5)"/>',
  boat:'<path d="m3 14 3 5h12l3-5H3Zm4-2 5-8 5 8H7Z"/><path d="m17 5 .5 1.5L19 7l-1.5.5L17 9l-.5-1.5L15 7l1.5-.5L17 5Z"/>',
};
const focusMemory=new WeakMap();
/** Renders into the existing shared sheet. A fresh render replaces its own rows only. */
export function renderWardrobe(container,value,{onEquip=()=>{},busy=false,error=''}={}){
  const state=readWardrobeState(value),doc=container.ownerDocument;
  const active=doc.activeElement,activeRow=container.contains(active)?active?.closest('[data-wardrobe-item]'):null;
  const remembered=activeRow?.dataset.wardrobeItem||(doc.activeElement===doc.body?focusMemory.get(container):null);
  const section=doc.createElement('section');section.className='sea-wardrobe';section.setAttribute('aria-label','옷장');
  section.setAttribute('aria-busy',String(busy));
  const intro=doc.createElement('p');intro.className='sea-wardrobe-intro';intro.textContent='해변에서 얻은 작은 선물을 골라 보세요. 한 번 얻은 선물은 계속 간직해요.';section.append(intro);
  for(const item of WARDROBE_ITEMS){
    const owned=state.unlocked.includes(item.id),wearing=state.equipped[item.slot]===item.id;
    const row=doc.createElement('div');row.className='sea-wardrobe-row';row.dataset.wardrobeItem=item.id;row.dataset.locked=String(!owned);
    const preview=doc.createElement('span');preview.className='sea-wardrobe-preview';preview.setAttribute('aria-hidden','true');preview.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">'+icons[item.icon]+'</svg>';
    const copy=doc.createElement('div');copy.className='sea-wardrobe-copy';
    const title=doc.createElement('strong');title.textContent=item.name;
    const detail=doc.createElement('p');detail.textContent=owned?item.detail:item.condition;copy.append(title,detail);
    const button=doc.createElement('button');button.type='button';button.id='sea-wardrobe-'+item.slot;button.className='sea-wardrobe-toggle';button.disabled=!owned;button.setAttribute('aria-disabled',String(busy||!owned));button.setAttribute('aria-pressed',String(wearing));button.setAttribute('aria-label',item.name+' '+(wearing?'벗기':owned?'착용':'아직 잠김'));button.textContent=wearing?'벗기':owned?'착용':'잠김';
    button.addEventListener('click',()=>{if(!busy&&owned)onEquip(item.slot,wearing?null:item.id);});
    row.append(preview,copy,button);section.append(row);
  }
  const status=doc.createElement('p');status.className='sea-wardrobe-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.textContent=error||(busy?'적용하고 있어요.':'');section.append(status);
  container.replaceChildren(section);
  if(remembered){
    if(busy)focusMemory.set(container,remembered);
    else{const next=section.querySelector('[data-wardrobe-item="'+remembered+'"] button');if(next&&!next.disabled)next.focus({preventScroll:true});focusMemory.delete(container);}
  }else focusMemory.delete(container);
  return section;
}
