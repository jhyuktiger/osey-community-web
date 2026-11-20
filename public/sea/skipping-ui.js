import { isSkippingChallengeToken, readChallengeThrow, readSkippingChallenge } from './skipping-challenge.js';
import { createSkippingChallengeReplay } from './skipping-challenge-replay.js';
import { resolveSkippingThrow } from './skipping-rules.js';

const MODES = Object.freeze({ practice:'연습', daily:'오늘의 도전', coin:'코인 던지기' });
const CHARGE_MS = 1100 / .76;
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const emptyState = () => ({coins:0,dailyRemaining:0,bestDistance:0,leaders:[],myRank:null,title:null,weekKey:''});
const errorCopy = Object.freeze({
  skipping_coin_required:'보관 중인 체험 코인이 없어요. 파크에서 채굴해 보세요.',
  skipping_daily_limit:'오늘의 순위 도전은 모두 마쳤어요. 무료 연습은 계속할 수 있어요.',
  skipping_attempt_expired:'준비 시간이 지났어요. 다시 준비해 주세요.',
  skipping_busy:'다른 화면에서 던지기를 준비 중이에요. 잠시 후 다시 확인해 주세요.',
  skipping_not_ready:'동작을 멈추고 바다에서 던지기를 다시 준비해 주세요.',
  skipping_attempt_missing:'던지기 준비를 찾지 못했어요. 다시 준비해 주세요.',
  skipping_live_required:'해변과 다시 연결한 뒤 던져 주세요.',
  skipping_spot_required:'던질 자리를 벗어났어요. 다시 준비해 주세요.',
  skipping_spots_full:'던질 자리에 친구들이 있어요. 잠시 후 다시 준비해 주세요.',
  skipping_replay_active:'방금 던진 코인이 멈추면 다시 준비해 주세요.',
  skipping_request_mismatch:'던지기 준비가 바뀌었어요. 다시 준비해 주세요.',
  skipping_storage_full:'지금은 새 기록을 남길 수 없어요. 잠시 후 다시 시도해 주세요.',
  skipping_controls_required:'새 조작을 사용하려면 화면을 새로고침해 주세요.',
  skipping_invalid_input:'방향과 힘을 다시 정해 주세요.',
  invalid_skipping_input:'방향과 힘을 다시 정해 주세요.',
  invalid_skipping_action:'던지기를 다시 준비해 주세요.',
  skipping_rate_limit:'잠시 쉬었다가 다시 던져 주세요.',
  skipping_challenge_missing:'도전 카드를 찾을 수 없어요. 친구에게 링크를 다시 받아 주세요.',
  skipping_challenge_expired:'도전 카드의 유효기간이 지났어요. 친구에게 새 링크를 받아 주세요.',
  skipping_challenge_receipt_missing:'공유할 기록을 찾지 못했어요. 새로 던진 뒤 다시 시도해 주세요.',
  skipping_challenge_owner:'내가 만든 도전 카드는 친구가 도전할 수 있어요.',
  skipping_challenge_complete:'이 카드에는 이미 도전했어요.',
  skipping_challenge_limit:'이 카드는 더 이상 새 도전을 받을 수 없어요.',
  temporarily_restricted:'해변 이용이 잠시 제한되어 있어요.',
});
function errorCode(error) {
  return typeof error?.code === 'string' ? error.code : typeof error?.message === 'string' ? error.message : '';
}
const errorMessage=key=>Object.hasOwn(errorCopy,key)?errorCopy[key]:'';
function friendlyError(error, committing = false) {
  return errorMessage(errorCode(error)) || (committing ? '결과 확인이 늦어지고 있어요. 같은 던지기의 결과를 다시 확인해 주세요.' : '해변에 연결하지 못했어요. 잠시 후 다시 준비해 주세요.');
}
function validAttempt(value) {
  return !!value && typeof value.id === 'string' && (Object.hasOwn(MODES,value.mode)||value.mode==='challenge') && Number.isFinite(value.expiresAt) && value.spot && [value.spot.x,value.spot.z,value.spot.rotation].every(Number.isFinite);
}
function validResult(value) {
  return !!value && typeof value.id === 'string' && Number.isFinite(value.distance) && value.distance >= 0 && Number.isFinite(value.bounces) && value.bounces >= 1 && Number.isFinite(value.duration) && value.duration > 0 && value.spot && [value.spot.x,value.spot.z,value.spot.rotation].every(Number.isFinite);
}
function normalizeState(value, previous) {
  if(!value || typeof value !== 'object')return previous;
  return {...previous,
    coins:Math.floor(clamp(finite(value.coins,previous.coins),0,100000)),
    dailyRemaining:Math.floor(clamp(finite(value.dailyRemaining,previous.dailyRemaining),0,3)),
    bestDistance:Math.max(0,finite(value.bestDistance,previous.bestDistance)),
    weekKey:typeof value.weekKey==='string'?value.weekKey:previous.weekKey,
    myRank:Number.isInteger(value.myRank)&&value.myRank>0?value.myRank:null,
    title:typeof value.title==='string'?value.title.slice(0,48):null,
    leaders:Array.isArray(value.leaders)?value.leaders.filter(row=>row&&typeof row.nickname==='string'&&Number.isFinite(row.distance)&&row.distance>=0&&Number.isInteger(row.rank)&&row.rank>0).slice(0,10).map(row=>({rank:row.rank,nickname:[...row.nickname].slice(0,16).join(''),distance:row.distance,color:typeof row.color==='string'?row.color:'blue',title:typeof row.title==='string'?row.title.slice(0,48):null})):previous.leaders,
    active:validAttempt(value.active)?{...value.active,spot:{...value.active.spot}}:null,
    lastResult:validResult(value.lastResult)?{...value.lastResult,spot:{...value.lastResult.spot}}:null,
  };
}

/** Server-owned resources/results; this controller owns only local input and view state. */
export function createSkippingController({request,onEnter=()=>true,onReady=()=>true,onExit=()=>{},onAim=()=>{},onReplay=()=>{},onResultShown=()=>{},onChange=()=>{},getSelfId=()=>null,now=()=>performance.now(),wallNow=()=>Date.now(),newId=()=>crypto.randomUUID(),schedule=setTimeout,cancel=clearTimeout}) {
  let state={open:false,status:'closed',connected:true,mode:'practice',aim:0,angle:.5,spin:0,power:0,skipping:emptyState(),attempt:null,result:null,error:'',
    challenge:null,sharedChallenge:null,sharePending:false,shareError:''};
  let epoch=0,revision=0,pendingCancel=null,destroyed=false,holdStarted=null,spinStarted=null,chargeTimer=null,replayTimer=null,lastCommit=null,errorKind=null;
  let audibleResultId=null,challengeToken=null,challengePrepareId=null;
  const seenResults=new Set();
  const copyThrow=record=>record?{...record,spot:{...record.spot}}:null;
  const copyChallenge=card=>card?{...card,original:copyThrow(card.original),response:copyThrow(card.response)}:null;
  const snapshot=()=>({...state,retryCommit:errorKind==='commit',challenge:copyChallenge(state.challenge),
    sharedChallenge:copyChallenge(state.sharedChallenge),skipping:{...state.skipping,leaders:state.skipping.leaders.map(row=>({...row}))},
    attempt:state.attempt?{...state.attempt,spot:{...state.attempt.spot}}:null,result:state.result?{...state.result,spot:{...state.result.spot}}:null});
  const changed=()=>{if(!destroyed)onChange(snapshot());};
  const clearCharge=()=>{if(chargeTimer!==null)cancel(chargeTimer);chargeTimer=null;};
  const releaseReservation=attempt=>{if(attempt?.id)Promise.resolve().then(()=>request({action:'cancel',attemptId:attempt.id})).catch(()=>{});};
  function mergeServerState(value,expectedRevision) {
    if(!value||typeof value!=='object'||Array.isArray(value)||expectedRevision!==undefined&&expectedRevision!==revision)return false;
    state.skipping=normalizeState(value,state.skipping);++revision;return true;
  }
  function sync(value,expectedRevision) {
    if(!mergeServerState(value?.skipping||value,expectedRevision))return false;
    const saved=state.skipping.lastResult;
    if(state.open && lastCommit && saved?.id===lastCommit.attemptId)acceptResult(saved);
    else changed();
    return true;
  }
  function acceptResult(result) {
    if(!validResult(result)||!state.open||result.id!==(state.attempt?.id||lastCommit?.attemptId))return false;
    if(state.mode==='challenge'){
      const response=readChallengeThrow(result),original=state.challenge?.original;
      if(result.mode!=='challenge'||!response||!original||response.seed!==original.seed||response.version!==original.version)return false;
      state.challenge={...state.challenge,response,canAttempt:false};
    }
    const first=!seenResults.has(result.id);
    seenResults.add(result.id);if(seenResults.size>32)seenResults.delete(seenResults.values().next().value);
    clearCharge();holdStarted=null;state.result={...result,spot:{...result.spot}};state.error='';errorKind=null;
    if(first) {
      const age=Number.isFinite(result.at)?Math.max(0,wallNow()-result.at*1000):0;
      const remaining=clamp(result.duration*1000-age,0,8000);
      if(replayTimer!==null)cancel(replayTimer);
      replayTimer=null;state.status=remaining>0?'replaying':'result';
      if(remaining>0){
        const ticket=epoch,id=result.id;
        onReplay({...result},audibleResultId===id);
        replayTimer=schedule(()=>{
          replayTimer=null;
          if(destroyed||!state.open||ticket!==epoch)return;
          state.status='result';changed();
          if(audibleResultId!==id||!state.open||state.status!=='result'||state.result?.id!==id)return;
          audibleResultId=null;
          onResultShown(snapshot().result);
        },remaining);
      }
    }
    changed();return true;
  }
  async function prepare(mode=state.mode) {
    const challenge=mode==='challenge';
    if(destroyed||!state.open||!state.connected||
       (challengeToken ? !challenge||!state.challenge?.canAttempt : !Object.hasOwn(MODES,mode))||
       ['committing','replaying','charging','spin','preparing'].includes(state.status))return false;
    if(mode==='coin'&&state.skipping.coins<1&&state.attempt?.mode!=='coin'){state.mode=mode;state.status='error';state.error=errorCopy.skipping_coin_required;errorKind='prepare';changed();return false;}
    if(mode==='daily'&&state.skipping.dailyRemaining<1){state.mode=mode;state.status='error';state.error=errorCopy.skipping_daily_limit;errorKind='prepare';changed();return false;}
    const previous=state.attempt||pendingCancel,ticket=++epoch;pendingCancel=previous;
    state.mode=mode;state.status='preparing';state.attempt=null;state.result=null;state.power=0;state.spin=0;state.error='';errorKind=null;lastCommit=null;audibleResultId=null;clearCharge();spinStarted=null;
    state.sharedChallenge=null;state.sharePending=false;state.shareError='';changed();
    try {
      if(previous){const cancelRevision=revision,response=await request({action:'cancel',attemptId:previous.id});mergeServerState(response?.skipping,cancelRevision);if(pendingCancel===previous)pendingCancel=null;}
      if(ticket!==epoch||!state.open||destroyed)return false;
      const requestId=challenge?(challengePrepareId??=newId()):newId();
      const expectedRevision=revision,response=await request({action:'prepare',requestId,mode,...(challenge?{challengeToken}:{})});
      const accepted=response?.attempt||response?.skipping?.active;
      if(ticket!==epoch||!state.open||destroyed){releaseReservation(accepted);return false;}
      mergeServerState(response?.skipping,expectedRevision);
      if(!validAttempt(accepted)||accepted.expiresAt<=wallNow()||(challenge&&accepted.mode!=='challenge'))throw Error('skipping_attempt_expired');
      if(challenge)challengePrepareId=null;
      state.attempt={...accepted,spot:{...accepted.spot}};state.mode=accepted.mode;
      if(onReady(state.attempt)===false){releaseReservation(state.attempt);exit();return false;}
      state.status='ready';onAim(state.aim);changed();return true;
    } catch(error) {
      if(ticket!==epoch||!state.open||destroyed)return false;
      if(pendingCancel)state.attempt={...pendingCancel,spot:{...pendingCancel.spot}};
      const key=errorCode(error);
      if(challenge&&Object.hasOwn(errorCopy,key))challengePrepareId=null;
      if(challenge&&!pendingCancel&&['skipping_challenge_complete','skipping_challenge_owner','skipping_challenge_limit'].includes(key))return loadChallenge(ticket);
      state.status='error';state.error=friendlyError(error);errorKind='prepare';changed();return false;
    }
  }
  async function loadChallenge(ticket=++epoch) {
    state.status='loading';state.challenge=null;state.error='';errorKind=null;changed();
    try {
      const response=await request({action:'challenge-read',token:challengeToken});
      if(ticket!==epoch||!state.open||destroyed)return false;
      const challenge=readSkippingChallenge(response?.challenge);
      if(!challenge||challenge.token!==challengeToken)throw Error('skipping_challenge_missing');
      state.challenge=challenge;state.status='challenge';changed();return true;
    } catch(error) {
      if(ticket!==epoch||!state.open||destroyed)return false;
      state.status='error';state.error=errorMessage(errorCode(error))||'도전 카드를 불러오지 못했어요. 다시 시도해 주세요.';errorKind='challenge-read';changed();return false;
    }
  }
  async function enter({mode='practice',challengeToken:token}={}) {
    if(destroyed||state.open||token!==undefined&&!isSkippingChallengeToken(token))return false;
    challengeToken=token??null;
    const ticket=++epoch;state.open=true;state.aim=0;state.mode=token?'challenge':Object.hasOwn(MODES,mode)?mode:'practice';state.status='loading';state.error='';state.result=null;state.attempt=null;lastCommit=null;errorKind=null;
    if(onEnter()===false){state.open=false;state.status='closed';changed();return false;}
    changed();
    if(!state.connected){state.status='error';state.error='해변과 다시 연결한 뒤 던져 주세요.';errorKind=token?'challenge-read':'prepare';changed();return false;}
    if(token)return loadChallenge(ticket);
    try {
      const expectedRevision=revision,response=await request();
      if(ticket!==epoch||!state.open||destroyed)return false;
      mergeServerState(response?.skipping,expectedRevision);
      const active=state.skipping.active;
      if(validAttempt(active)&&active.mode!=='challenge'&&active.expiresAt>wallNow()){
        state.attempt={...active,spot:{...active.spot}};state.mode=active.mode;
        if(onReady(state.attempt)===false){releaseReservation(state.attempt);exit();return false;}
        state.status='ready';onAim(state.aim);changed();return true;
      }
      return await prepare(state.mode);
    } catch(error) {
      if(ticket!==epoch||!state.open||destroyed)return false;
      if(pendingCancel)state.attempt={...pendingCancel,spot:{...pendingCancel.spot}};
      state.status='error';state.error=friendlyError(error);errorKind='prepare';changed();return false;
    }
  }
  function cancelHold(message='') {
    if(holdStarted===null)return false;
    clearCharge();holdStarted=null;state.power=0;state.status='ready';state.error=message;changed();return true;
  }
  function beginHold() {
    if(destroyed||!state.open||!state.connected||state.status!=='ready'||!validAttempt(state.attempt))return false;
    if(state.attempt.expiresAt<=wallNow()){state.status='error';state.error=errorCopy.skipping_attempt_expired;errorKind='prepare';changed();return false;}
    holdStarted=now();state.power=0;state.error='';state.status='charging';changed();
    const pulse=()=>{chargeTimer=null;if(holdStarted===null||!state.open||state.status!=='charging')return;state.power=clamp((now()-holdStarted)/CHARGE_MS,0,1);changed();chargeTimer=schedule(pulse,32);};
    chargeTimer=schedule(pulse,32);return true;
  }
  async function commit(packet) {
    if(!state.open||!state.connected||destroyed)return false;
    const ticket=epoch;state.status='committing';state.error='';errorKind=null;changed();
    try {
      const expectedRevision=revision,response=await request(packet);
      // Resources can still settle after closing; presentation must not reopen.
      mergeServerState(response?.skipping,expectedRevision);
      if(ticket!==epoch||!state.open||destroyed){changed();return false;}
      if(!acceptResult(response?.result))throw Error('missing_result');
      return true;
    } catch(error) {
      if(ticket!==epoch||!state.open||destroyed)return false;
      // A socket result may have confirmed while this HTTP response failed.
      if(state.result?.id===packet.attemptId)return true;
      const key=errorCode(error);
      errorKind=Object.hasOwn(errorCopy,key)?'prepare':'commit';
      state.status='error';state.error=friendlyError(error,errorKind==='commit');changed();return false;
    }
  }
  async function releaseHold() {
    if(holdStarted===null||state.status!=='charging')return false;
    const duration=Math.max(0,now()-holdStarted);clearCharge();holdStarted=null;
    if(!state.connected){state.status='error';state.error='해변과 다시 연결한 뒤 던져 주세요.';errorKind='prepare';changed();return false;}
    if(duration<100){state.status='ready';state.power=0;state.error='조금 길게 눌렀다가 놓아 보세요.';changed();return false;}
    state.power=clamp(duration/CHARGE_MS,0,1);
    if(state.challenge?.original.version===1)return submitThrow();
    state.status='spin';spinStarted=now();state.spin=0;changed();
    const pulse=()=>{chargeTimer=null;if(spinStarted===null||!state.open||state.status!=='spin')return;state.spin=((now()-spinStarted)%1200)/1200;changed();chargeTimer=schedule(pulse,32);};
    chargeTimer=schedule(pulse,32);return true;
  }
  async function tapSpin() {
    if(!state.open||!state.connected||state.status!=='spin'||spinStarted===null)return false;
    if(state.attempt.expiresAt<=wallNow()){clearCharge();spinStarted=null;state.status='error';state.error=errorCopy.skipping_attempt_expired;errorKind='prepare';changed();return false;}
    const position=((now()-spinStarted)%1200)/1200;clearCharge();spinStarted=null;state.spin=position;
    return submitThrow({angle:state.angle,spin:Math.round((1-Math.abs(position*2-1))*10000)/10000});
  }
  function submitThrow(skill={}) {
    if(state.attempt.expiresAt<=wallNow()){state.status='error';state.error=errorCopy.skipping_attempt_expired;errorKind='prepare';changed();return false;}
    lastCommit={action:'commit',attemptId:state.attempt.id,aim:state.aim,power:Math.round(state.power*10000)/10000,...skill};
    audibleResultId=lastCommit.attemptId;
    return commit({...lastCommit});
  }
  function setAim(value) {
    if(!state.open||!['ready','loading','preparing'].includes(state.status)||!Number.isFinite(value))return false;
    state.aim=clamp(value,-1,1);onAim(state.aim);changed();return true;
  }
  function setAngle(value) {
    if(!state.open||state.status!=='ready'||!Number.isFinite(value))return false;
    state.angle=clamp(value,0,1);changed();return true;
  }
  function applyEvent(event) {
    if(!event||event.type!=='skipping-throw'||!state.open)return false;
    const self=getSelfId();if(self&&event.playerId&&event.playerId!==self)return false;
    return acceptResult(event);
  }
  async function retry() {
    if(!state.open||!state.connected||destroyed)return false;
    if(errorKind==='commit'&&lastCommit)return commit({...lastCommit});
    if(errorKind==='challenge-read')return loadChallenge();
    return prepare(state.mode);
  }
  async function createChallenge() {
    if(!state.open||!state.connected||state.status!=='result'||state.mode==='challenge'||!state.result||state.sharePending)return false;
    const ticket=epoch,attemptId=state.result.id;
    state.sharePending=true;state.shareError='';changed();
    try {
      const response=await request({action:'challenge-create',attemptId});
      if(ticket!==epoch||destroyed)return false;
      const challenge=readSkippingChallenge(response?.challenge);
      if(!challenge?.isOwner)throw Error('skipping_challenge_receipt_missing');
      state.sharedChallenge=challenge;return true;
    } catch(error) {
      if(ticket!==epoch||destroyed)return false;
      const key=errorCode(error);
      state.shareError=key==='skipping_challenge_limit'?'지금은 도전 카드를 더 만들 수 없어요.':errorMessage(key)||'도전 카드를 만들지 못했어요. 다시 시도해 주세요.';
      return false;
    } finally {
      if(ticket===epoch&&!destroyed){state.sharePending=false;changed();}
    }
  }
  function setConnected(value) {
    state.connected=Boolean(value);
    if(!state.connected)audibleResultId=null;
    if(!state.connected&&state.open){cancelHold();if(state.status==='spin'){clearCharge();spinStarted=null;state.status='ready';state.power=0;}if(state.status!=='error')state.error='해변과 다시 연결한 뒤 던져 주세요.';changed();}
    else {if(state.connected&&state.error==='해변과 다시 연결한 뒤 던져 주세요.')state.error='';changed();}
  }
  function exit() {
    if(!state.open)return false;
    const prior=state.attempt||pendingCancel;pendingCancel=null;const committing=state.status==='committing'||errorKind==='commit';
    ++epoch;clearCharge();holdStarted=null;spinStarted=null;if(replayTimer!==null)cancel(replayTimer);replayTimer=null;
    state.open=false;state.status='closed';state.attempt=null;state.result=null;state.power=0;state.error='';lastCommit=null;audibleResultId=null;errorKind=null;
    challengeToken=null;challengePrepareId=null;state.challenge=null;state.sharedChallenge=null;state.sharePending=false;state.shareError='';
    // A committed/uncertain request owns its final debit; cancel is never a refund.
    if(prior&&!committing)releaseReservation(prior);
    onExit();changed();return true;
  }
  function destroy(){if(destroyed)return;exit();destroyed=true;++epoch;clearCharge();if(replayTimer!==null)cancel(replayTimer);}
  return {enter,exit,prepare,setMode:prepare,getRevision:()=>revision,retry,createChallenge,beginHold,releaseHold,cancelHold,setAim,setAngle,tapSpin,sync,applyEvent,setConnected,isOpen:()=>state.open,getState:snapshot,destroy};
}

/** One owner for pointer/Space hold. Cancellation never aliases a release. */
export function bindSkippingHold({button,target=window,isEnabled,onStart,onRelease,onCancel}) {
  let pointer=null,releasedPointer=null,keyboard=false,assistive=false,landscape=target.innerWidth>target.innerHeight;const removers=[];
  const listen=(surface,type,fn,options)=>{surface.addEventListener(type,fn,options);removers.push(()=>surface.removeEventListener(type,fn,options));};
  const stop=event=>{event.preventDefault();event.stopPropagation();};
  const reservesSpace=event=>{
    const path=event.composedPath?.()||[];
    if(!path.length)for(let node=event.target;node;node=node.parentElement||node.parentNode)path.push(node);
    return !path.includes(button)&&path.some(node=>node?.isContentEditable||['INPUT','TEXTAREA','SELECT','BUTTON','A','AREA','SUMMARY'].includes(node?.tagName));
  };
  const cancelAll=()=>{const active=pointer!==null||keyboard||assistive;const id=pointer;pointer=null;releasedPointer=null;keyboard=false;assistive=false;if(id!==null)try{button.releasePointerCapture?.(id);}catch{}if(active)onCancel();};
  // A fresh physical gesture owns its own click, even if the browser omitted
  // the previous gesture's compatibility click or reuses its pointer ID.
  listen(target,'pointerdown',()=>{releasedPointer=null;},true);
  listen(target,'click',event=>{
    if(releasedPointer===null||!(event.detail>0))return;
    if(Number.isFinite(event.pointerId)&&event.pointerId!==releasedPointer)return;
    releasedPointer=null;stop(event);event.stopImmediatePropagation?.();
  },true);
  listen(button,'pointerdown',event=>{
    if(!isEnabled()||pointer!==null||keyboard||assistive||event.button!==undefined&&event.button!==0)return;
    stop(event);if(onStart()===false)return;pointer=event.pointerId;try{button.setPointerCapture(pointer);}catch{}
  });
  const up=event=>{if(event.pointerId!==pointer)return;stop(event);const id=pointer;pointer=null;releasedPointer=id;try{button.releasePointerCapture?.(id);}catch{}onRelease();};
  const canceled=event=>{if(event.pointerId===pointer){stop(event);cancelAll();}};
  listen(button,'pointerup',up);listen(target,'pointerup',up);listen(button,'pointercancel',canceled);listen(target,'pointercancel',canceled);listen(button,'lostpointercapture',canceled);
  listen(target,'keydown',event=>{
    if(event.code!=='Space'&&event.key!==' ')return;
    if(!isEnabled()||event.isComposing||event.keyCode===229||reservesSpace(event))return;
    stop(event);if(event.repeat||keyboard||assistive||pointer!==null)return;
    if(onStart()!==false)keyboard=true;
  },true);
  listen(target,'keyup',event=>{if(event.code!=='Space'&&event.key!==' ')return;if(!keyboard)return;stop(event);keyboard=false;onRelease();},true);
  listen(target,'blur',cancelAll);
  listen(target,'resize',()=>{
    const next=target.innerWidth>target.innerHeight;
    if(next===landscape)return;
    landscape=next;
    if(pointer!==null)cancelAll();
  });
  const doc=button.ownerDocument||target.document;if(doc?.addEventListener)listen(doc,'visibilitychange',()=>{if(doc.hidden)cancelAll();});
  // Assistive activation remains a separate two-click hold. The global capture
  // guard above also catches physical clicks retargeted after this button hides.
  listen(button,'click',event=>{
    stop(event);if(event.detail!==0||!isEnabled()||pointer!==null||keyboard)return;
    if(assistive){assistive=false;onRelease();}
    else if(onStart()!==false)assistive=true;
  });
  return ()=>{cancelAll();for(const remove of removers)remove();};
}

function make(doc,tag,className,text){const node=doc.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;}
function modeDescription(mode){return mode==='coin'?'체험 코인 1개로 빛나는 물결을 만들어요.':mode==='daily'?'하루 3회, 이번 주 순위에 도전해요.':'코인을 쓰지 않고 마음껏 연습해요.';}
function nextThrowTip(result) {
  const modern=result?.version===2,input=modern?result:{aim:result?.aim,power:result?.power};
  const current=resolveSkippingThrow(input,result?.seed);
  if(!current)return '';
  const candidates=[{input:{...input,power:.76},tip:input.power<.76?'다음에는 조금 더 길게 눌러 노란 구간에서 놓아 보세요.':'다음에는 조금 더 일찍 놓아 노란 구간을 맞춰 보세요.'}];
  if(modern)candidates.push(
    {input:{...input,angle:.5},tip:input.angle<.5?'다음에는 던질 각도를 중간으로 조금 높여 보세요.':'다음에는 던질 각도를 중간으로 조금 낮춰 보세요.'},
    {input:{...input,spin:1},tip:'다음에는 회전 막대가 노란 구간 가운데에 올 때 눌러 보세요.'},
  );
  let largestGain=0,tip=modern?'지금의 힘과 각도, 회전 타이밍을 기억해 두세요.':'지금의 힘 조절을 기억해 두세요.';
  // Use the shared scoring rules to find the most useful single adjustment.
  for(const candidate of candidates){const gain=resolveSkippingThrow(candidate.input,result.seed).distance-current.distance;if(gain>largestGain){largestGain=gain;tip=candidate.tip;}}
  return tip;
}

/** A compact canvas-side panel; the host keeps its own normal HUD/input suspended. */
export function createSkippingGame(options) {
  const {mount,onInvite=()=>{},onMine=()=>{},getChallengeUrl}=options;
  if(!mount?.ownerDocument)throw Error('Skipping game needs a DOM mount');
  const doc=mount.ownerDocument,target=doc.defaultView||window;
  mount.classList.add('sea-skipping');mount.hidden=true;mount.setAttribute('aria-label','달빛바다 물수제비');
  const top=make(doc,'header','skipping-top'),brand=make(doc,'div','skipping-brand'),symbol=make(doc,'img',''),brandText=make(doc,'div',''),kicker=make(doc,'p','skipping-kicker','달빛별모래 · 바다 놀이'),heading=make(doc,'h2','','물수제비');symbol.src='/sea/assets/brand/moonlight-symbol.svg';symbol.alt='';symbol.width=32;symbol.height=32;brandText.append(kicker,heading);brand.append(symbol,brandText);
  const close=make(doc,'button','skipping-close','해변으로'),closeMark=make(doc,'span','skipping-close-mark','×');close.type='button';close.setAttribute('aria-label','물수제비를 마치고 해변으로 돌아가기');closeMark.setAttribute('aria-hidden','true');close.append(closeMark);top.append(brand,close);
  const panel=make(doc,'section','skipping-panel'),stats=make(doc,'div','skipping-stats'),wallet=make(doc,'span','skipping-wallet'),quota=make(doc,'span','skipping-quota');stats.append(wallet,quota);
  const modes=make(doc,'div','skipping-modes');modes.setAttribute('role','group');modes.setAttribute('aria-label','던지기 방식');const modeButtons=new Map();
  for(const [id,label]of Object.entries(MODES)){const button=make(doc,'button','',label);button.type='button';button.dataset.skippingMode=id;button.setAttribute('aria-pressed',String(id==='practice'));modes.append(button);modeButtons.set(id,button);}
  const description=make(doc,'p','skipping-description'),aimWrap=make(doc,'label','skipping-aim'),aimLabel=make(doc,'span','','던질 방향'),aim=make(doc,'input','');aim.type='range';aim.min='-1';aim.max='1';aim.step='.02';aim.value='0';aim.setAttribute('aria-label','던질 방향');const aimValue=make(doc,'span','skipping-aim-value','정면');aimWrap.append(aimLabel,aim,aimValue);
  const steps=make(doc,'p','skipping-steps','1. 각도를 고르세요. 2. 눌렀다 놓아 힘을 정하세요. 3. 회전 타이밍에 눌러 던지세요.');
  const angleWrap=make(doc,'label','skipping-angle'),angleLabel=make(doc,'span','','던질 각도'),angle=make(doc,'input','');angle.type='range';angle.min='0';angle.max='1';angle.step='.05';angle.value='.5';angle.setAttribute('aria-label','던질 각도');const angleValue=make(doc,'span','skipping-angle-value','중간');angleWrap.append(angleLabel,angle,angleValue);
  const spinButton=make(doc,'button','skipping-spin','노란 구간에서 눌러 회전 주기');spinButton.type='button';
  const gauge=make(doc,'div','skipping-gauge');gauge.setAttribute('aria-hidden','true');const band=make(doc,'span','skipping-gauge-target'),fill=make(doc,'span','skipping-gauge-fill');gauge.append(band,fill);
  const hint=make(doc,'p','skipping-hint','꾹 눌렀다가 노란 구간에서 놓아 보세요.');
  const status=make(doc,'p','skipping-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const charge=make(doc,'button','skipping-charge','꾹 누르고 놓기');charge.type='button';charge.setAttribute('aria-label','꾹 눌렀다 놓아 던질 힘 정하기');charge.setAttribute('aria-description','Space 키를 눌렀다 놓아 힘을 정하세요. 보조 기술에서는 한 번 눌러 시작하고 다시 누르면 힘이 정해져요. 다음으로 회전 버튼을 눌러 던지세요.');
  const resultCard=make(doc,'div','skipping-result'),resultKicker=make(doc,'p','skipping-result-kicker'),distance=make(doc,'p','skipping-distance'),resultDetails=make(doc,'p','skipping-result-details'),resultTip=make(doc,'p','skipping-result-details skipping-tip');resultCard.append(resultKicker,distance,resultDetails,resultTip);
  const actions=make(doc,'div','skipping-result-actions'),again=make(doc,'button','skipping-again','한 번 더'),invite=make(doc,'button','skipping-invite','친구 초대');again.type=invite.type='button';actions.append(again,invite);
  const shareButton=make(doc,'button','skipping-invite skipping-challenge-create','친구 도전 카드 만들기');
  const shareTools=make(doc,'div','skipping-share-tools'),shareLink=make(doc,'input','skipping-share-link'),shareCopy=make(doc,'button','skipping-invite skipping-share-copy','링크 복사'),shareNative=make(doc,'button','skipping-invite','공유하기');
  const shareNote=make(doc,'p','skipping-share-note','이 링크로 7일 동안 도전할 수 있어요.'),shareStatus=make(doc,'p','skipping-share-status');
  shareButton.type=shareCopy.type=shareNative.type='button';shareLink.type='url';shareLink.readOnly=true;
  shareLink.setAttribute('aria-label','친구 도전 카드 링크');shareStatus.setAttribute('role','status');
  shareNative.hidden=typeof target.navigator?.share!=='function';
  shareTools.append(shareLink,shareCopy,shareNative,shareNote);
  const challengeCard=make(doc,'section','skipping-challenge-card'),challengeTitle=make(doc,'h3','skipping-challenge-heading'),challengeDescription=make(doc,'p','skipping-challenge-description');
  const comparison=make(doc,'dl','skipping-challenge-comparison');comparison.setAttribute('aria-live','polite');
  const firstLabel=make(doc,'dt',''),firstScore=make(doc,'dd',''),first=make(doc,'div','skipping-challenge-score');
  const secondLabel=make(doc,'dt',''),secondScore=make(doc,'dd',''),second=make(doc,'div','skipping-challenge-score');
  const firstDistance=make(doc,'strong',''),firstBounces=make(doc,'span',''),secondDistance=make(doc,'strong',''),secondBounces=make(doc,'span','');
  firstScore.append(firstDistance,firstBounces);secondScore.append(secondDistance,secondBounces);
  first.append(firstLabel,firstScore);second.append(secondLabel,secondScore);comparison.append(first,second);
  const preview=make(doc,'canvas','skipping-challenge-replay'),previewButton=make(doc,'button','skipping-invite skipping-challenge-preview-button','원본 다시 보기'),startChallenge=make(doc,'button','skipping-again','같은 조건으로 던지기');
  preview.hidden=true;preview.setAttribute('aria-hidden','true');previewButton.type=startChallenge.type='button';
  const replayStatus=make(doc,'p','skipping-challenge-replay-status');replayStatus.setAttribute('role','status');replayStatus.hidden=true;
  challengeCard.append(challengeTitle,comparison,challengeDescription,preview,previewButton,replayStatus,startChallenge);
  const retry=make(doc,'button','skipping-retry','다시 준비하기');retry.type='button';
  const mine=make(doc,'button','skipping-mine','채굴하러 가기');mine.type='button';
  const rankings=make(doc,'details','skipping-rankings'),summary=make(doc,'summary','','이번 주 해변 순위'),myRecord=make(doc,'p','skipping-my-record'),title=make(doc,'p','skipping-title'),list=make(doc,'ol','skipping-leader-list'),empty=make(doc,'p','skipping-rank-empty','아직 순위 기록이 없어요. 오늘의 도전으로 첫 기록을 남겨 보세요.');rankings.append(summary,myRecord,title,list,empty);
  const note=make(doc,'p','skipping-note','체험 코인은 놀이용이에요. 코인 종류가 거리를 늘리지는 않아요.');
  const throwControls=make(doc,'div','skipping-throw-controls');
  throwControls.append(gauge,hint,status,charge,spinButton,retry);
  panel.append(stats,modes,description,steps,aimWrap,angleWrap,throwControls,resultCard,actions,shareButton,shareTools,shareStatus,challengeCard,mine,rankings,note);mount.append(top,panel);
  let previousFocus=null,lastRows='',wasOpen=false,lastAnnounced='',outsidePress=null;const removers=[];
  let shareToken=null,sharingMessage='';
  const demo=createSkippingChallengeReplay(preview,target);
  const listen=(surface,type,fn,opts)=>{surface.addEventListener(type,fn,opts);removers.push(()=>surface.removeEventListener(type,fn,opts));};
  const controller=createSkippingController({...options,onEnter:()=>{previousFocus=doc.activeElement;return options.onEnter?.()!==false;},onChange:value=>{render(value);options.onChange?.(value);}});
  function render(value) {
    mount.hidden=!value.open;mount.dataset.status=value.status;mount.dataset.mode=value.mode;
    if(!value.open)outsidePress=null;
    if(value.open&&!wasOpen)queueMicrotask(()=>{if(controller.isOpen())close.focus({preventScroll:true});});
    if(!value.open&&wasOpen&&previousFocus?.isConnected)previousFocus.focus?.({preventScroll:true});wasOpen=value.open;
    const compact=value.status==='committing'||value.status==='replaying';
    const focusedInput=value.status==='charging'||value.status==='spin';
    const busy=compact||value.status==='loading'||value.status==='preparing',playing=compact||focusedInput,resultVisible=value.status==='result'&&!!value.result;
    const isChallenge=value.mode==='challenge',challengeIntro=value.status==='challenge',challengeError=isChallenge&&value.status==='error';
    const showChallenge=Boolean(value.open&&value.challenge&&(challengeIntro||resultVisible));
    const legacyChallenge=isChallenge&&value.challenge?.original.version===1;
    const noInput=challengeIntro||challengeError||(isChallenge&&value.status==='loading');
    stats.hidden=modes.hidden=rankings.hidden=note.hidden=compact||focusedInput||isChallenge;
    description.hidden=stats.hidden&&!(isChallenge&&value.status==='ready');steps.hidden=compact||resultVisible||focusedInput||noInput;
    steps.textContent=legacyChallenge?'방향을 고른 뒤 꾹 눌렀다 놓으면 던져요.':'1. 각도를 고르세요. 2. 눌렀다 놓아 힘을 정하세요. 3. 회전 타이밍에 눌러 던지세요.';
    wallet.textContent=value.status==='loading'?'코인 확인 중…':'체험 코인 '+value.skipping.coins+'개'+(value.attempt?.mode==='coin'&&!resultVisible?' · 1개 준비 중':'');quota.textContent=value.status==='loading'?'':'오늘의 도전 '+value.skipping.dailyRemaining+'회 남음';
    for(const [id,button]of modeButtons){button.setAttribute('aria-pressed',String(id===value.mode));button.disabled=busy||value.status==='charging'||value.status==='spin'||!value.connected;}
    description.textContent=isChallenge?'친구 도전 · 코인과 오늘의 도전 횟수는 그대로예요.':modeDescription(value.mode);
    aimWrap.hidden=resultVisible||compact||focusedInput||noInput;aim.disabled=busy||playing||!value.connected;aim.value=String(value.aim);aimValue.textContent=Math.abs(value.aim)<.08?'정면':value.aim<0?'왼쪽으로':'오른쪽으로';
    angleWrap.hidden=aimWrap.hidden||legacyChallenge;angle.disabled=value.status!=='ready'||!value.connected;angle.value=String(value.angle);angleValue.textContent=value.angle<.35?'낮게':value.angle>.65?'높게':'중간';
    fill.style.transform=`scaleX(${value.status==='spin'?value.spin:value.power})`;band.style.left=value.status==='spin'?'40%':'70%';band.style.right=value.status==='spin'?'40%':'17%';gauge.hidden=resultVisible||compact||noInput;hint.hidden=gauge.hidden||value.status==='error';
    hint.textContent=value.status==='spin'?'막대가 노란 구간에 오면 눌러 회전을 주고 던져요.':value.status==='charging'?(value.power>=.70&&value.power<=.83?'지금 놓아 보세요!':value.power>.83?(legacyChallenge?'힘이 조금 넘쳤어요.':'힘이 조금 넘쳤어요. 놓으면 회전을 정해요.'):'힘을 모으는 중이에요…'):'꾹 눌렀다가 노란 구간에서 놓아 보세요.';
    charge.hidden=resultVisible||compact||noInput||value.status==='error'||value.status==='spin';spinButton.hidden=value.status!=='spin';spinButton.disabled=!value.connected;charge.disabled=!value.connected||!['ready','charging'].includes(value.status);charge.classList.toggle('is-charging',value.status==='charging');charge.textContent=value.status==='charging'?(legacyChallenge?'손을 떼면 던져요':'손을 떼면 회전을 정해요'):busy?'던지기 준비 중…':'꾹 누르고 놓기';
    charge.setAttribute('aria-description',legacyChallenge?'Space 키를 눌렀다 놓아 던지세요. 보조 기술에서는 한 번 눌러 시작하고 다시 누르면 던져요.':'Space 키를 눌렀다 놓아 힘을 정하세요. 보조 기술에서는 한 번 눌러 시작하고 다시 누르면 힘이 정해져요. 다음으로 회전 버튼을 눌러 던지세요.');
    const message=value.error||(value.status==='loading'?(isChallenge?'도전 카드를 불러오고 있어요.':'내 코인과 기록을 불러오고 있어요.'):value.status==='preparing'?'바다에 던질 자리를 준비하고 있어요.':value.status==='committing'?'던지기 결과를 확인하고 있어요.':value.status==='replaying'?'코인이 물 위를 튕기고 있어요.':'');
    if(message!==lastAnnounced){status.textContent=message;lastAnnounced=message;}status.hidden=!message;
    resultCard.hidden=!resultVisible||isChallenge;actions.hidden=value.status!=='result'||isChallenge;again.disabled=!value.connected;retry.hidden=value.status!=='error';retry.disabled=!value.connected;retry.textContent=value.retryCommit?'결과 다시 확인':isChallenge&&!value.challenge?'카드 다시 불러오기':'다시 준비하기';
    resultTip.textContent=resultVisible?nextThrowTip(value.result):'';resultTip.hidden=!resultTip.textContent;
    const tipCard=isChallenge?challengeCard:resultCard;if(resultTip.parentNode!==tipCard)tipCard.append(resultTip);
    throwControls.hidden=[gauge,hint,status,charge,spinButton,retry].every(control=>control.hidden);
    shareButton.hidden=!resultVisible||isChallenge||!getChallengeUrl||Boolean(value.sharedChallenge);
    shareButton.disabled=!value.connected||value.sharePending;
    shareButton.textContent=value.sharePending?'도전 카드 만드는 중…':'친구 도전 카드 만들기';
    const activeShare=value.open&&resultVisible&&value.sharedChallenge;
    if(shareToken!==(activeShare?.token??null)){
      shareToken=activeShare?.token??null;sharingMessage='';
      shareLink.value=shareToken&&getChallengeUrl?getChallengeUrl(shareToken):'';
    }
    shareTools.hidden=!activeShare;
    shareStatus.textContent=value.shareError||sharingMessage;shareStatus.hidden=!resultVisible||!shareStatus.textContent;
    challengeCard.hidden=!showChallenge;
    if(showChallenge){
      const {original,response,isOwner,canAttempt}=value.challenge;
      challengeTitle.textContent=isOwner?'내 물수제비 도전 카드':'친구의 물수제비 도전';
      firstLabel.textContent=isOwner?'내 기록':'친구 기록';secondLabel.textContent=isOwner?'친구 기록':'내 기록';
      firstDistance.textContent=original.distance.toFixed(1)+' m';firstBounces.textContent=original.bounces+'번 튕김';
      second.hidden=!response;
      if(response){secondDistance.textContent=response.distance.toFixed(1)+' m';secondBounces.textContent=response.bounces+'번 튕김';}
      challengeDescription.textContent=response?'':isOwner?'링크를 받은 친구가 같은 조건에서 던질 수 있어요.':canAttempt?'코인과 오늘의 도전 횟수를 쓰지 않아요.':'이 카드에서 새 도전을 받을 수 있는 인원이 찼어요.';
      challengeDescription.hidden=!challengeDescription.textContent;
      startChallenge.hidden=!canAttempt;startChallenge.disabled=!value.connected;
    }else{
      if(!preview.hidden)demo.stop();
      preview.hidden=true;previewButton.disabled=false;replayStatus.hidden=true;
    }
    mine.hidden=value.mode!=='coin'||value.skipping.coins>0||value.attempt?.mode==='coin'||busy||playing;mine.disabled=!value.connected;
    if(resultVisible){resultKicker.textContent=value.result.ranked?'이번 주 순위 도전':value.result.mode==='coin'?'코인 물수제비':'연습 기록';distance.textContent=value.result.distance.toFixed(1)+'m';resultDetails.textContent=value.result.bounces+'번 튕김'+(value.result.version===2?' · 각도 '+(value.result.angle<.35?'낮게':value.result.angle>.65?'높게':'중간')+' · 회전 '+Math.round(value.result.spin*100)+'%':'')+(value.result.quality==='perfect'?' · 멋진 던지기!':'')+(value.result.ranked?' · 순위 기록 저장':' · 순위에는 반영되지 않아요');}
    myRecord.textContent='내 최고 기록 '+value.skipping.bestDistance.toFixed(1)+'m'+(value.skipping.myRank?' · '+value.skipping.myRank+'위':'');title.textContent=value.skipping.title||'';title.hidden=!value.skipping.title;
    const rows=JSON.stringify(value.skipping.leaders);if(rows!==lastRows){lastRows=rows;list.replaceChildren();for(const row of value.skipping.leaders){const item=make(doc,'li',''),rank=make(doc,'span','skipping-rank',String(row.rank)),name=make(doc,'span','skipping-rank-name',row.nickname),record=make(doc,'strong','',row.distance.toFixed(1)+'m');item.append(rank,name,record);list.append(item);}}empty.hidden=value.skipping.leaders.length>0;
  }
  listen(close,'click',()=>controller.exit());listen(again,'click',()=>controller.prepare());listen(retry,'click',()=>controller.retry());listen(invite,'click',()=>onInvite(controller.getState().result));listen(mine,'click',()=>{controller.exit();onMine();});
  listen(shareButton,'click',async()=>{
    if(await controller.createChallenge())shareCopy.focus({preventScroll:true});
  });
  async function useShareLink(native) {
    const token=shareToken,url=shareLink.value;
    if(!token||!url)return;
    let feedback;
    try {
      if(native)await target.navigator.share({title:'물수제비 친구 도전',url});
      else {await target.navigator.clipboard.writeText(url);feedback='도전 링크를 복사했어요.';}
    } catch(error) {
      if(native&&error?.name==='AbortError')return;
      if(shareToken!==token)return;
      shareLink.focus();shareLink.select?.();feedback='링크를 선택했어요. 복사해서 친구에게 보내 주세요.';
    }
    if(shareToken===token&&feedback){sharingMessage=feedback;render(controller.getState());}
  }
  listen(shareCopy,'click',()=>useShareLink(false));listen(shareNative,'click',()=>useShareLink(true));
  listen(startChallenge,'click',async()=>{
    if(await controller.prepare('challenge')&&controller.getState().status==='ready')charge.focus({preventScroll:true});
  });
  listen(previewButton,'click',()=>{
    const original=controller.getState().challenge?.original;
    if(!original||previewButton.disabled)return;
    preview.hidden=false;previewButton.disabled=true;replayStatus.hidden=false;replayStatus.textContent='원본 궤적을 재생하고 있어요.';
    if(demo.play(original,()=>{previewButton.disabled=false;replayStatus.textContent='원본 궤적을 표시했어요.';}))return;
    preview.hidden=true;previewButton.disabled=false;replayStatus.textContent='이 기기에서 궤적을 재생할 수 없어요.';
  });
  for(const [id,button]of modeButtons)listen(button,'click',()=>controller.setMode(id));
  listen(aim,'input',()=>controller.setAim(Number(aim.value)));listen(angle,'input',()=>controller.setAngle(Number(angle.value)));listen(spinButton,'click',()=>controller.tapSpin());
  const insideGame=event=>{
    const path=event.composedPath?.();
    return path ? path.includes(top)||path.includes(panel) : top.contains(event.target)||panel.contains(event.target);
  };
  // Wait for a click that starts and ends outside the game UI without dragging.
  const moved=event=>Math.hypot(event.clientX-outsidePress.x,event.clientY-outsidePress.y)>8;
  listen(target,'pointerdown',event=>{
    outsidePress=controller.isOpen()&&event.pointerType==='mouse'&&event.button===0&&!insideGame(event)
      ? {id:event.pointerId,x:event.clientX,y:event.clientY,released:false} : null;
  },true);
  listen(target,'pointermove',event=>{
    if(outsidePress&&outsidePress.id===event.pointerId&&moved(event))outsidePress=null;
  },true);
  listen(target,'pointerup',event=>{
    if(!outsidePress||outsidePress.id!==event.pointerId)return;
    if(insideGame(event)||moved(event))outsidePress=null;
    else outsidePress.released=true;
  },true);
  listen(target,'pointercancel',event=>{if(outsidePress&&outsidePress.id===event.pointerId)outsidePress=null;},true);
  listen(target,'blur',()=>{outsidePress=null;});
  listen(target,'click',event=>{
    const released=outsidePress?.released;
    outsidePress=null;
    if(!released||!controller.isOpen()||event.detail<=0||insideGame(event))return;
    event.preventDefault();event.stopPropagation();controller.exit();
  },true);
  listen(target,'keydown',event=>{if(!controller.isOpen()||event.key!=='Escape')return;event.preventDefault();event.stopPropagation();controller.exit();},true);
  const unbind=bindSkippingHold({button:charge,target,isEnabled:()=>controller.isOpen()&&controller.getState().connected&&['ready','charging'].includes(controller.getState().status),onStart:()=>controller.beginHold(),onRelease:()=>controller.releaseHold(),onCancel:()=>controller.cancelHold()});
  render(controller.getState());
  return {...controller,destroy(){demo.stop();unbind();for(const remove of removers)remove();controller.destroy();mount.replaceChildren();mount.hidden=true;}};
}
