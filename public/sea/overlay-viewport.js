/** Keep modal covers inside the visible viewport without resizing the 3D world. */
export function bindOverlayViewport({root,window:win=globalThis.window,viewport=win?.visualViewport}={}) {
  if(!root?.style?.setProperty)throw Error('Overlay viewport needs a styled root');
  const names=['--sea-overlay-height','--sea-overlay-top'],prior=new Map(),owned=new Map(),removers=[];
  let destroyed=false;
  for(const name of names)prior.set(name,{value:root.style.getPropertyValue(name),priority:root.style.getPropertyPriority?.(name)||''});
  const positive=value=>typeof value==='number'&&Number.isFinite(value)&&value>0;
  function update(){
    if(destroyed)return;
    const height=positive(viewport?.height)?viewport.height:positive(win?.innerHeight)?win.innerHeight:1;
    const top=typeof viewport?.offsetTop==='number'&&Number.isFinite(viewport.offsetTop)?Math.max(0,viewport.offsetTop):0;
    for(const [name,value]of [[names[0],height+'px'],[names[1],top+'px']]){
      if(root.style.getPropertyValue(name)!==value||(root.style.getPropertyPriority?.(name)||'')!=='')root.style.setProperty(name,value);
      owned.set(name,value);
    }
  }
  const listen=(surface,event)=>{
    if(!surface?.addEventListener)return;
    surface.addEventListener(event,update);removers.push(()=>surface.removeEventListener?.(event,update));
  };
  listen(viewport,'resize');listen(viewport,'scroll');listen(win,'resize');update();
  function destroy(){
    if(destroyed)return;destroyed=true;for(const remove of removers)remove();
    for(const name of names){
      // Leave a later owner's change alone when this binding is removed.
      if(root.style.getPropertyValue(name)!==owned.get(name)||(root.style.getPropertyPriority?.(name)||'')!=='')continue;
      const before=prior.get(name);if(before.value)root.style.setProperty(name,before.value,before.priority);else root.style.removeProperty(name);
    }
    owned.clear();prior.clear();
  }
  return {destroy};
}
