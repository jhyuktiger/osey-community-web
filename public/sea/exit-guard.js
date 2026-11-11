export const SEA_HOME_URL = 'https://osey.app/';
let sequence = 0;

/** Confirms only the explicitly marked home link; normal browser new-tab gestures stay native. */
export function createSeaExitGuard({document:doc=globalThis.document,mount=doc?.body,onConfirmNavigate,onHomeRequest=()=>false,onOpen=()=>{},onClose=()=>{},canClose=()=>true}={}) {
  if(!doc?.createElement||!mount?.append||typeof onConfirmNavigate!=='function')throw Error('Exit guard needs a DOM mount and navigation callback');
  const id='sea-exit-'+(++sequence),removers=[];
  let active=false,destroyed=false,confirmed=false,returnFocus=null;
  const node=(tag,className,text)=>{const value=doc.createElement(tag);value.className=className;if(text!==undefined)value.textContent=text;return value;};
  const cover=node('div','sea-exit-cover');cover.hidden=true;
  const dialog=node('section','sea-exit-dialog');dialog.tabIndex=-1;dialog.setAttribute('role','alertdialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby',id+'-title');dialog.setAttribute('aria-describedby',id+'-description');
  const title=node('h2','sea-exit-title','해변을 나갈까요?');title.id=id+'-title';
  const description=node('p','sea-exit-description','오세이 홈페이지로 이동합니다. 다시 돌아오면 이 브라우저의 기록을 이어갈 수 있어요.');description.id=id+'-description';
  const actions=node('div','sea-exit-actions'),stay=node('button','sea-exit-stay','해변에 머물기'),confirm=node('button','sea-exit-confirm','오세이 홈으로 이동');stay.type=confirm.type='button';
  actions.append(stay,confirm);dialog.append(title,description,actions);cover.append(dialog);mount.append(cover);
  const listen=(surface,type,fn,options)=>{surface.addEventListener(type,fn,options);removers.push(()=>surface.removeEventListener(type,fn,options));};
  const stop=event=>{if(event.stopImmediatePropagation)event.stopImmediatePropagation();else event.stopPropagation?.();};
  function open(trigger=doc.activeElement) {
    if(destroyed||active)return false;
    returnFocus=trigger?.focus?trigger:doc.activeElement;confirmed=false;active=true;
    if(onOpen({trigger:returnFocus})===false){active=false;returnFocus=null;return false;}
    cover.hidden=false;stay.focus({preventScroll:true});return true;
  }
  function finish(reason,restore=true) {
    if(!active)return false;
    active=false;cover.hidden=true;const previous=returnFocus;returnFocus=null;
    onClose({reason});
    if(restore&&previous?.isConnected!==false)previous?.focus?.({preventScroll:true});
    return true;
  }
  function close(reason='cancel') {
    if(destroyed||!active||confirmed||canClose(reason)===false)return false;
    return finish(reason);
  }
  function confirmExit(event) {
    event?.preventDefault();if(event)stop(event);
    if(destroyed||!active||confirmed||canClose('confirm')===false)return false;
    confirmed=true;finish('confirm',false);onConfirmNavigate(SEA_HOME_URL);return true;
  }
  listen(doc,'click',event=>{
    if(destroyed||event.defaultPrevented||event.button!==undefined&&event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const link=event.target?.closest?.('a[data-sea-home]');if(!link||link.hasAttribute('download'))return;
    const target=link.getAttribute('target');if(target&&target.toLowerCase()!=='_self')return;
    event.preventDefault();stop(event);if(!onHomeRequest(link))open(link);
  },true);
  listen(stay,'click',event=>{event.preventDefault();stop(event);close('cancel');});
  listen(confirm,'click',confirmExit);
  listen(cover,'click',event=>{if(event.target!==cover)return;event.preventDefault();stop(event);close('backdrop');});
  listen(doc,'keydown',event=>{
    if(!active||cover.hidden)return;
    // Contain game shortcuts without cancelling ordinary button activation defaults.
    stop(event);
    if(event.key==='Escape'){event.preventDefault();close('escape');return;}
    if(event.key!=='Tab')return;
    event.preventDefault();const choices=[stay,confirm].filter(button=>!button.disabled&&!button.hidden&&button.tabIndex!==-1);
    if(!choices.length){dialog.focus({preventScroll:true});return;}
    const current=choices.indexOf(doc.activeElement),next=event.shiftKey?(current<=0?choices.length-1:current-1):(current<0?0:(current+1)%choices.length);
    choices[next].focus({preventScroll:true});
  },true);
  listen(doc,'keyup',event=>{if(active&&!cover.hidden)stop(event);},true);
  listen(doc,'focusin',event=>{if(active&&!cover.hidden&&!dialog.contains(event.target))stay.focus({preventScroll:true});},true);
  function destroy(){
    if(destroyed)return;
    if(active)finish('destroy');destroyed=true;
    for(const remove of removers)remove();cover.remove();returnFocus=null;
  }
  return {open,close,isOpen:()=>active,destroy};
}
