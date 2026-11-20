/** Local-only beach photography. No photos leave this device unless its owner shares them. */
export const PHOTO_SPOT = Object.freeze({x:2.1,z:3.3});
export const PHOTO_POSES = Object.freeze([
  Object.freeze({id:'wave',label:'손 흔들기'}),
  Object.freeze({id:'heart',label:'하트'}),
  Object.freeze({id:'cheer',label:'환호'}),
]);

export async function sharePhotoFile(file, navigatorSurface = globalThis.navigator) {
  if (!file || typeof navigatorSurface?.share !== 'function' || typeof navigatorSurface?.canShare !== 'function') return 'unsupported';
  try {
    if (!navigatorSurface.canShare({files:[file]})) return 'unsupported';
    await navigatorSurface.share({files:[file],title:'달빛별모래 · 해변 사진'});
    return 'shared';
  } catch(error) {
    if(error?.name === 'AbortError') return 'cancelled';
    return 'unsupported';
  }
}

function imageReady(source, ImageConstructor) {
  return new Promise((resolve,reject) => {
    const image = new ImageConstructor();
    image.onload = () => {image.onload=null;image.onerror=null;resolve(image);};
    image.onerror = () => {image.onload=null;image.onerror=null;reject(new Error('Photo image could not load.'));};
    image.src = source;
  });
}

/** Composite the actual shutter image and the existing local brand symbol into one PNG. */
export async function composePhoto(blob, {documentSurface=globalThis.document, ImageConstructor=globalThis.Image}={}) {
  const sourceUrl = URL.createObjectURL(blob);
  try {
    const [image,logo] = await Promise.all([
      imageReady(sourceUrl,ImageConstructor),
      imageReady(new URL('./assets/brand/moonlight-symbol-light.svg',import.meta.url).href,ImageConstructor),
    ]);
    const scale=Math.min(1,2048/Math.max(image.naturalWidth,image.naturalHeight));
    const canvas=documentSurface.createElement('canvas');
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
    const ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('Photo canvas is unavailable.');
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const markWidth=Math.min(238,canvas.width*.48),markHeight=markWidth*.28;
    const margin=Math.max(12,Math.round(canvas.width*.022));
    const x=canvas.width-margin-markWidth,y=canvas.height-margin-markHeight;
    ctx.fillStyle='rgba(12,34,66,.78)';
    if(typeof ctx.roundRect==='function'){ctx.beginPath();ctx.roundRect(x,y,markWidth,markHeight,markHeight*.16);ctx.fill();}
    else ctx.fillRect(x,y,markWidth,markHeight);
    ctx.drawImage(logo,x+markWidth*.045,y+markHeight*.12,markHeight*.76,markHeight*.76);
    const textX=x+markWidth*.29;
    ctx.textBaseline='middle';ctx.fillStyle='#f8f7f3';
    ctx.font='600 '+Math.round(markWidth*.085)+'px "Avenir Next", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    ctx.fillText('달빛별모래',textX,y+markHeight*.40,markWidth*.66);
    ctx.font='500 '+Math.max(8,Math.round(markWidth*.037))+'px "Avenir Next", sans-serif';ctx.fillStyle='#c8dcff';
    ctx.fillText('MOONLIGHT SHORE',textX,y+markHeight*.73,markWidth*.66);
    return await new Promise((resolve,reject)=>canvas.toBlob(result=>result?resolve(result):reject(new Error('Photo composition failed.')),'image/png'));
  } finally {URL.revokeObjectURL(sourceUrl);}
}

export function createPhotoBooth({mount,world,getInviteUrl=()=>null,getInviteLabel=()=>null,onOpen=()=>{},onClose=()=>{}}={}) {
  if(!mount||!world)throw new Error('Photo booth needs a mount and world.');
  const doc=mount.ownerDocument||document;
  const win=doc.defaultView||window;
  const element=doc.createElement('section');
  element.className='sea-photo-booth';element.hidden=true;
  element.setAttribute('role','dialog');element.setAttribute('aria-modal','true');element.setAttribute('aria-label','해변 사진관');
  element.innerHTML=`
    <header class="sea-photo-heading sea-photo-glass">
      <div><span class="sea-photo-eyebrow">MOONLIGHT SHORE</span><h2>해변 사진관</h2><p>친구와 같은 풍경을 담아 보세요.</p></div>
      <button type="button" class="sea-photo-close" data-photo="close" aria-label="사진관 닫기">닫기</button>
    </header>
    <div class="sea-photo-viewfinder" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <output class="sea-photo-countdown" aria-live="assertive" hidden></output>
    <div class="sea-photo-result" hidden><img alt="달빛별모래 해변에서 찍은 사진" draggable="false"></div>
    <div class="sea-photo-panel sea-photo-glass">
      <div class="sea-photo-live-controls">
        <fieldset class="sea-photo-poses"><legend>사진 속 내 포즈</legend><div>${PHOTO_POSES.map(pose=>`<button type="button" data-pose="${pose.id}" aria-pressed="${pose.id==='wave'}">${pose.label}</button>`).join('')}</div></fieldset>
        <button type="button" class="sea-photo-shutter" data-photo="capture"><span class="sea-photo-shutter-icon" aria-hidden="true"></span><span>3초 후 촬영</span></button>
        <p class="sea-photo-help">화면 안의 친구와 강아지도 함께 담겨요.</p>
      </div>
      <div class="sea-photo-result-controls" hidden>
        <h3>해변의 한 장</h3>
        <p class="sea-photo-result-note">이름표 없이 사진을 남겼어요.</p>
        <div class="sea-photo-file-actions"><button type="button" class="sea-photo-primary" data-photo="share">사진 공유</button><button type="button" data-photo="save">사진 저장</button></div>
        <button type="button" class="sea-photo-retake" data-photo="retake">다시 찍기</button>
      </div>
      <div class="sea-photo-invite"><button type="button" data-photo="invite">같은 장소 초대 링크 복사</button><input class="sea-photo-invite-url" type="url" readonly aria-label="같은 장소 초대 링크" hidden></div>
      <p class="sea-photo-status" role="status" aria-live="polite"></p>
      <p class="sea-photo-privacy">사진은 이 기기에만 만들어져요.</p>
    </div>`;
  mount.appendChild(element);
  const find=selector=>element.querySelector(selector);
  const liveControls=find('.sea-photo-live-controls'),resultControls=find('.sea-photo-result-controls'),result=find('.sea-photo-result'),preview=find('.sea-photo-result img');
  const countdown=find('.sea-photo-countdown'),status=find('.sea-photo-status'),captureButton=find('[data-photo="capture"]'),shareButton=find('[data-photo="share"]'),inviteInput=find('.sea-photo-invite-url');
  let opened=false,destroyed=false,timer=0,generation=0,busy=false,photoFile=null,photoUrl=null,previousFocus=null,pose='wave';
  const listeners=[];
  const listen=(target,event,handler,options)=>{target.addEventListener(event,handler,options);listeners.push(()=>target.removeEventListener(event,handler,options));};
  function revokePhoto(){if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl=null;photoFile=null;preview.removeAttribute('src');}
  function clearCountdown(){if(timer)win.clearTimeout(timer);timer=0;countdown.hidden=true;countdown.value='';}
  function showStatus(text){status.textContent=text;}
  function setBusy(value){busy=value;captureButton.disabled=value;element.querySelectorAll('[data-pose]').forEach(button=>button.disabled=value);}
  function resetPreview(){revokePhoto();liveControls.hidden=false;resultControls.hidden=true;result.hidden=true;inviteInput.hidden=true;setBusy(false);showStatus('');}
  function close({restoreFocus=true}={}){
    if(!opened)return false;
    opened=false;generation++;clearCountdown();revokePhoto();world.endPhoto();element.hidden=true;setBusy(false);
    onClose();
    if(restoreFocus&&previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
    previousFocus=null;return true;
  }
  function open(){
    if(destroyed||opened)return false;
    if(!world.beginPhoto({pose})){return false;}
    previousFocus=doc.activeElement;opened=true;generation++;element.hidden=false;resetPreview();
    onOpen();refreshInvite();find('[data-photo="close"]').focus({preventScroll:true});return true;
  }
  async function takePhoto(token){
    if(!opened||token!==generation)return;
    countdown.hidden=true;showStatus('사진을 만들고 있어요.');
    try{
      const raw=await world.capturePhoto();
      if(!opened||token!==generation)return;
      const composite=await composePhoto(raw,{documentSurface:doc,ImageConstructor:win.Image});
      if(!opened||token!==generation)return;
      revokePhoto();
      const date=new Date().toISOString().replace(/[:.]/g,'-');
      photoFile=new win.File([composite],'moonlight-shore-'+date+'.png',{type:'image/png'});
      photoUrl=URL.createObjectURL(photoFile);preview.src=photoUrl;
      liveControls.hidden=true;resultControls.hidden=false;result.hidden=false;setBusy(false);
      try{shareButton.hidden=!(typeof win.navigator.canShare==='function'&&typeof win.navigator.share==='function'&&win.navigator.canShare({files:[photoFile]}));}
      catch(error){shareButton.hidden=true;}
      showStatus('사진을 저장하거나 공유해 보세요.');
      (shareButton.hidden?find('[data-photo="save"]'):shareButton).focus({preventScroll:true});
    }catch(error){if(opened&&token===generation){setBusy(false);showStatus('사진을 만들지 못했어요. 다시 찍어 주세요.');}}
  }
  function startCountdown(){
    if(!opened||busy)return;
    setBusy(true);showStatus('포즈를 유지해 주세요.');
    const token=++generation,deadline=Date.now()+3000;
    const tick=()=>{
      if(!opened||token!==generation)return;
      const remaining=Math.ceil((deadline-Date.now())/1000);
      if(remaining<=0){timer=0;void takePhoto(token);return;}
      countdown.hidden=false;if(countdown.value!==String(remaining))countdown.value=String(remaining);
      timer=win.setTimeout(tick,Math.min(100,deadline-Date.now()));
    };tick();
  }
  async function copyInvite(){
    refreshInvite();
    const url=getInviteUrl();
    if(typeof url!=='string'||!/^https?:\/\//.test(url)){showStatus('초대 링크를 준비하고 있어요. 잠시 후 다시 눌러 주세요.');return;}
    const label=getInviteLabel()||'같은 장소 초대 링크';
    try{await win.navigator.clipboard.writeText(url);showStatus(label+'를 복사했어요.');}
    catch(error){inviteInput.value=url;inviteInput.setAttribute('aria-label',label);inviteInput.hidden=false;inviteInput.focus();inviteInput.select();showStatus('아래 링크를 길게 눌러 복사해 주세요.');}
  }
  listen(element,'click',event=>{
    const poseButton=event.target.closest('[data-pose]');
    if(poseButton&&!busy){if(world.setPhotoPose(poseButton.dataset.pose)){pose=poseButton.dataset.pose;element.querySelectorAll('[data-pose]').forEach(button=>button.setAttribute('aria-pressed',String(button===poseButton)));}return;}
    const action=event.target.closest('[data-photo]')?.dataset.photo;
    if(action==='close')close();
    else if(action==='capture')startCountdown();
    else if(action==='retake'){generation++;clearCountdown();resetPreview();captureButton.focus({preventScroll:true});}
    else if(action==='invite')void copyInvite();
    else if(action==='save'&&photoFile&&photoUrl){const link=doc.createElement('a');link.href=photoUrl;link.download=photoFile.name;link.hidden=true;element.appendChild(link);link.click();link.remove();showStatus('사진을 저장했어요.');}
    else if(action==='share'&&photoFile){const file=photoFile;void sharePhotoFile(file,win.navigator).then(outcome=>{if(!opened||photoFile!==file)return;if(outcome==='shared')showStatus('사진을 공유했어요.');else if(outcome==='unsupported')showStatus('사진 저장을 눌러 기기에 저장해 주세요.');});}
  });
  listen(element,'keydown',event=>{
    if(!opened)return;
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();return;}
    if(event.key==='Tab'){
      const buttons=[...element.querySelectorAll('button:not([disabled]),input:not([hidden])')].filter(button=>!button.hidden&&button.getClientRects().length);
      const first=buttons[0],last=buttons.at(-1);
      if(event.shiftKey&&doc.activeElement===first){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&doc.activeElement===last){event.preventDefault();first?.focus();}
    }
    event.stopPropagation();
  });
  listen(doc,'visibilitychange',()=>{if(doc.hidden)close({restoreFocus:false});});
  listen(win,'resize',()=>{
    if(!opened)return;
    world.resize();
    if(busy){generation++;clearCountdown();setBusy(false);showStatus('화면이 바뀌어 촬영을 멈췄어요. 다시 찍어 주세요.');}
  });
  function refreshInvite(){const label=getInviteLabel()||'같은 장소 초대 링크';find('[data-photo="invite"]').textContent=label+' 복사';}
  return {element,open,close,isOpen:()=>opened,refreshInvite,destroy(){if(destroyed)return;close({restoreFocus:false});destroyed=true;listeners.forEach(remove=>remove());element.remove();}};
}
