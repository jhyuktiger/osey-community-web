'use client';

import {useEffect,useRef} from 'react';
import type {SiteLocale} from './locales';
import {markNavigationBlocked} from './navigation-outcome';
import {isSamePageInquirySearchHandoff} from '../lib/inquiry-context';
import styles from './inquiry-navigation-guard.module.css';

const copy:Record<SiteLocale,{title:string;description:string;stay:string;leave:string}>={
 ko:{title:'작성 중인 문의가 있어요',description:'이 페이지를 떠나면 작성한 내용이 사라집니다. 계속 작성할까요?',stay:'계속 작성',leave:'작성 내용 지우고 이동'},
 en:{title:'Your inquiry is still being written',description:'Leaving this page will discard your draft. Would you like to keep writing?',stay:'Keep writing',leave:'Discard draft and leave'},
 'zh-CN':{title:'您还有未完成的咨询',description:'离开此页面将丢失已填写的内容。要继续填写吗？',stay:'继续填写',leave:'放弃内容并离开'},
 ja:{title:'書きかけのお問い合わせがあります',description:'このページを離れると、入力した内容は失われます。続けて書きますか？',stay:'入力を続ける',leave:'入力内容を破棄して移動'},
 es:{title:'Su consulta aún está en preparación',description:'Si sale de esta página, se perderá lo que ha escrito. ¿Desea seguir escribiendo?',stay:'Seguir escribiendo',leave:'Descartar y salir'},
 id:{title:'Pertanyaan Anda belum selesai',description:'Jika meninggalkan halaman ini, tulisan Anda akan hilang. Ingin melanjutkan menulis?',stay:'Lanjut menulis',leave:'Hapus tulisan dan keluar'},
 vi:{title:'Bạn đang viết dở câu hỏi',description:'Nếu rời trang này, nội dung đã viết sẽ bị mất. Bạn có muốn viết tiếp không?',stay:'Viết tiếp',leave:'Xóa bản nháp và rời trang'},
};

// Navigation API is an enhancement only. WebKit and noncancelable history
// traversals retain the browser's document-unload protection where supported.
type TraversalEvent=Event&{navigationType:string;destination:{url:string;key:string;sameDocument:boolean}};
type NavigationSurface=EventTarget&{traverseTo(key:string):{committed:Promise<unknown>;finished:Promise<unknown>}};

export function InquiryNavigationGuard({dirty,locale,onDiscard}:{dirty:boolean;locale:SiteLocale;onDiscard:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const stay=useRef<HTMLButtonElement>(null);
 const opener=useRef<HTMLElement|null>(null);
 const pending=useRef<(()=>void)|null>(null);
 const replay=useRef(false);
 const allowedTraversal=useRef<string|null>(null);
 const allowUnload=useRef(false);
 const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const text=copy[locale];

 function close(){
  pending.current=null;
  dialog.current?.close();
  const previous=opener.current;opener.current=null;
  if(previous?.isConnected&&previous.getClientRects().length)previous.focus({preventScroll:true});
  else if(previous)document.querySelector<HTMLElement>('[data-language-switcher] summary')?.focus({preventScroll:true});
 }
 function leave(){
  const navigate=pending.current;
  close();
  if(!navigate)return;
  replay.current=true;allowUnload.current=true;
  onDiscard();
  navigate();
  timer.current=setTimeout(()=>{replay.current=false;},0);
 }

 useEffect(()=>{
  if(!dirty)return;
  replay.current=false;
  allowUnload.current=false;
  const ask=(navigate:()=>void,source:HTMLElement|null)=>{
   if(pending.current||!dialog.current)return;
   opener.current=source;pending.current=navigate;
   dialog.current.showModal();stay.current?.focus({preventScroll:true});
  };
  const click=(event:MouseEvent)=>{
   if(replay.current||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   const anchor=event.target instanceof Element?event.target.closest<HTMLAnchorElement>('a[href]'):null;
   if(!anchor||anchor.hasAttribute('download')||(anchor.target&&anchor.target!=='_self'))return;
   const url=new URL(anchor.href,location.href);
   if(url.protocol!=='http:'&&url.protocol!=='https:'){
    // Opening a mail client keeps the form in place; don't add an unload prompt.
    if(url.protocol==='mailto:'){
     allowUnload.current=true;
     timer.current=setTimeout(()=>{allowUnload.current=false;},0);
    }
    return;
   }
   if(url.origin===location.origin&&url.pathname===location.pathname&&url.search===location.search)return;
   if(isSamePageInquirySearchHandoff(location.href,url.href))return;
   markNavigationBlocked(event);event.preventDefault();event.stopImmediatePropagation();
   const source=event.detail===0&&document.activeElement instanceof HTMLElement?document.activeElement:anchor;
   ask(()=>{if(anchor.isConnected)anchor.click();},source);
  };
  const unload=(event:BeforeUnloadEvent)=>{
   if(allowUnload.current)return;
   event.preventDefault();event.returnValue='';
  };
  // WebKit 27.2 advances its traversal bookkeeping after preventDefault:
  // replay can reload this page or skip an entry. Keep its native Back intact.
  const webkit=/AppleWebKit/.test(navigator.userAgent)&&!/(Chrome|Chromium|Edg)\//.test(navigator.userAgent);
  const navigation=webkit?undefined:(window as unknown as {navigation?:NavigationSurface}).navigation;
  const traverse=(event:Event)=>{
   const movement=event as TraversalEvent;
   if(allowedTraversal.current===movement.destination?.key){allowedTraversal.current=null;return;}
   if(replay.current||movement.navigationType!=='traverse'||!movement.cancelable||!movement.destination.sameDocument)return;
   const url=new URL(movement.destination.url);
   if(url.pathname===location.pathname&&url.search===location.search)return;
   event.preventDefault();
   ask(()=>{
    allowedTraversal.current=movement.destination.key;
    const traversal=navigation?.traverseTo(movement.destination.key);
    if(traversal){
     void traversal.committed.catch(()=>{});
     void traversal.finished.catch(()=>{}).finally(()=>{allowedTraversal.current=null;});
    }
   },document.activeElement instanceof HTMLElement?document.activeElement:null);
  };
  document.addEventListener('click',click,true);
  window.addEventListener('beforeunload',unload);
  navigation?.addEventListener('navigate',traverse);
  return()=>{
   document.removeEventListener('click',click,true);
   window.removeEventListener('beforeunload',unload);
   navigation?.removeEventListener('navigate',traverse);
   clearTimeout(timer.current);
   replay.current=false;
   pending.current=null;
   dialog.current?.close();
  };
 },[dirty]);

 return <dialog ref={dialog} id="inquiry-leave-dialog" className={styles.dialog} aria-modal="true" aria-labelledby="inquiry-leave-title" aria-describedby="inquiry-leave-description"
  onCancel={event=>{event.preventDefault();close();}}
  onKeyDown={event=>{
   if(event.key!=='Tab')return;
   const buttons=event.currentTarget.querySelectorAll('button');
   if(event.shiftKey&&document.activeElement===buttons[0]){event.preventDefault();buttons[1]?.focus();}
   else if(!event.shiftKey&&document.activeElement===buttons[1]){event.preventDefault();buttons[0]?.focus();}
  }}>
  <h2 id="inquiry-leave-title">{text.title}</h2>
  <p id="inquiry-leave-description">{text.description}</p>
  <div className={styles.actions}>
   <button ref={stay} id="inquiry-keep-writing" type="button" className="button" onClick={close}>{text.stay}</button>
   <button id="inquiry-leave-page" type="button" className="button secondary" onClick={leave}>{text.leave}</button>
  </div>
 </dialog>;
}
