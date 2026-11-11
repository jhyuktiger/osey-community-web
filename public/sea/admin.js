import { createAdminClient, createLatestRequest, AdminError, isActiveExpiry, mergeReportUpdate } from './admin-client.js';
import { createDemoAdminClient } from './admin-demo.js';

const preview = new URLSearchParams(location.search).get('preview') === '1';
const client = preview ? createDemoAdminClient() : createAdminClient();
const $ = id => document.getElementById(id);
const panel = $('tab-panel'), sheet = $('detail-sheet'), sheetContent = $('sheet-content');
const labels = {
  tabs:{reports:'신고함',rooms:'해변',health:'장애',audit:'기록'},
  statuses:{pending:'접수됨',reviewing:'검토 중',resolved:'처리 완료',dismissed:'조치 없이 종료'},
  reasons:{spam:'스팸', 'inappropriate-name':'부적절한 이름', harassment:'괴롭힘', blocking:'이동 방해', other:'기타', safety:'안전 확보', 'review-complete':'검토 완료'},
  actions:{restrict:'여행자 임시 제한',release:'여행자 제한 해제',lock:'해변 입장 임시 제한',unlock:'해변 입장 제한 해제','report-reviewing':'신고 검토 시작','report-resolved':'신고 처리 완료','report-dismissed':'신고 조치 없이 종료',report_status:'신고 상태 변경'},
  failures:{connection:'해변 연결', 'boat-save':'종이배 저장', recovery:'복구'},
};
const state = {tab:'reports',status:'pending',items:[],cursor:null,overview:null,loading:false,saving:false,ready:false};
const latest = createLatestRequest(), roomLatest = createLatestRequest();
let currentDetail = null, dialogReturnFocus = null;

// All names, labels and API values enter the DOM through textContent.
function node(tag, className, text) {
  const element=document.createElement(tag);
  if(className) element.className=className;
  if(text!==undefined && text!==null) element.textContent=String(text);
  return element;
}
function button(text, className, action) {
  const element=node('button',`button ${className || ''}`,text);element.type='button';
  if(action) element.addEventListener('click',action);
  return element;
}
function date(value) {
  const parsed=new Date(value);
  return value && Number.isFinite(parsed.getTime()) ? new Intl.DateTimeFormat('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(parsed) : '기록 없음';
}
function roomName(id) { return `해변 · ${String(id || '').slice(-6)}`; }
function nickname(id, room) { return room?.players?.find(person=>person.id===id)?.nickname || `여행자 · ${String(id || '').slice(-6)}`; }
function badge(status, custom) { return node('span',`badge ${status}`,custom || labels.statuses[status] || '상태 확인 필요'); }
function errorText(error) { return error instanceof AdminError ? error.message : '정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'; }
function authFailure(error) { return ['admin_auth_required','admin_forbidden','admin_not_configured'].includes(error?.code); }
function announce(message, error=false) {
  const notice=$('notice');notice.textContent=message;notice.className=`notice${error?' error':''}`;notice.hidden=!message;
}
function loading(text='정보를 불러오는 중') { const wrap=node('div','loading');wrap.append(node('span','spinner'),node('span','',text));return wrap; }
function empty(title,description,symbol='✓') {
  const wrap=node('div','empty');wrap.append(node('span','empty-symbol',symbol),node('h3','',title),node('p','',description));return wrap;
}
function busy() {
  $('refresh').disabled=state.loading || state.saving;
  $('refresh').textContent=state.loading?'불러오는 중':'새로고침';
  document.querySelectorAll('[data-tab]').forEach(item=>item.disabled=state.saving);
  $('close-sheet').disabled=state.saving;
}
function gate(error) {
  state.ready=false;latest.cancel();roomLatest.cancel();
  if(sheet.open) sheet.close();
  $('workspace').hidden=true;$('gate').hidden=false;
  const root=$('gate');root.replaceChildren();root.setAttribute('aria-busy','false');
  const code=error?.code;
  const title=code==='admin_forbidden'?'운영 권한을 확인해 주세요':code==='temporarily_unavailable'?'잠시 연결할 수 없습니다':'운영자 로그인 연결이 필요합니다';
  const description=code==='admin_forbidden'?'현재 로그인한 계정에는 해변 운영 권한이 없습니다. 등록된 운영자 계정으로 다시 접속해 주세요.':code==='temporarily_unavailable'?'로그인 또는 운영 서비스에 연결하지 못했습니다. 잠시 후 다시 확인해 주세요.':'운영자 로그인 연결을 완료한 뒤 이용할 수 있습니다. 연결이 준비되어 있다면 로그인을 다시 확인해 주세요.';
  root.append(node('span','eyebrow','OSEY 운영'),node('h1','',title),node('p','',description));
  const actions=node('div','gate-actions');
  const retry=node('a','button primary','로그인 다시 확인');retry.href='/sea/admin';
  const demo=node('a','button-link','예시 화면 둘러보기');demo.href='/sea/admin?preview=1';
  actions.append(retry,demo);root.append(actions);
}
function renderOverview() {
  const root=$('overview');root.replaceChildren();
  for(const [key,label] of [['pending','접수된 신고'],['reviewing','검토 중'],['resolved','처리 완료'],['rooms','신고된 해변']]) {
    const metric=node('dl','metric');metric.append(node('dt','',label),node('dd','',state.overview?.counts?.[key] ?? '—'));root.append(metric);
  }
}
function heading(title,description) {
  const wrap=node('div','section-heading'), content=node('div');content.append(node('h2','',title),node('p','',description));wrap.append(content);return wrap;
}
function reportCard(report) {
  const card=button('','list-card card-button',()=>openReport(report));
  const head=node('div','card-heading'),end=node('div','card-end');end.append(badge(report.status),node('span','chevron','›'));
  head.append(node('h3','',report.targetNickname || '이름 없는 여행자'),end);
  const meta=node('div','card-meta');meta.append(node('span','',roomName(report.roomId)),node('span','',date(report.createdAt)));
  card.append(head,node('p','card-reason',labels.reasons[report.reason] || '기타'),meta);return card;
}
function roomCard(room) {
  const card=button('','list-card card-button',()=>openRoom(room.roomId));
  const head=node('div','card-heading');head.append(node('h3','',roomName(room.roomId)),node('span','chevron','›'));
  card.append(head,node('p','card-reason',`누적 신고 ${room.reportCount ?? 0}건`),node('p','timestamp',`최근 신고 ${date(room.lastReportedAt)}`));return card;
}
function auditCard(entry) {
  const card=node('article','list-card');
  const head=node('div','audit-line');head.append(node('h3','audit-kind',labels.actions[entry.action] || '운영 조치'),node('span','timestamp',date(entry.createdAt)));
  card.append(head,node('p','audit-meta',`${roomName(entry.roomId)}${entry.reason?` · ${labels.reasons[entry.reason] || '사유 기록됨'}`:''}`));
  const actor = String(entry.operatorId || '').replace(/[^a-zA-Z0-9_-]/g,'').slice(-6);
  card.append(node('p','audit-meta',actor ? `운영자 · ${actor}` : '운영자 · 식별값 없음'));
  if(entry.targetId) card.append(node('p','audit-meta',`대상 · ${String(entry.targetId).slice(-6)}`));
  if(entry.expiresAt) card.append(node('p','audit-meta',`효력 종료 ${date(entry.expiresAt)}`));
  const result=entry.result==='ok' || entry.result==='success' || entry.result==='applied' ? '반영됨' : entry.result==='failed' ? '실패' : '기록됨';
  card.append(node('p','audit-meta',`결과: ${result}`));return card;
}
function renderHealth() {
  panel.append(heading('장애 현황','기록된 오류를 항목별로 확인합니다.'));
  const list=node('div','list');
  for(const category of ['connection','boat-save','recovery']) {
    const failure=state.overview?.failures?.find(item=>item.category===category);
    const card=node('article','list-card health-card'),left=node('div'),right=node('div','health-count');
    left.append(node('h3','',labels.failures[category]),node('p','timestamp',`최근 기록 ${date(failure?.lastAt)}`));
    right.append(node('strong','',failure?.count ?? 0),node('small','','기록된 오류'));card.append(left,right);list.append(card);
  }
  panel.append(list,node('p','health-note','수집된 오류 기록을 표시합니다. 오류가 0건이어도 전체 서비스의 정상 작동을 보장하지는 않습니다.'),node('p','count-note',`정보 확인 ${date(state.overview?.updatedAt)}`));
}
function renderPanel() {
  const focused=document.activeElement?.dataset?.focusKey;
  panel.replaceChildren();panel.setAttribute('aria-busy',String(state.loading));panel.setAttribute('aria-label',labels.tabs[state.tab]);
  if(state.tab==='reports') {
    panel.append(heading('신고함','대상과 사유를 확인한 뒤 처리 상태를 정해 주세요.'));
    const filters=node('div','filters');filters.setAttribute('aria-label','신고 상태');
    for(const [status,label] of Object.entries(labels.statuses)) {
      const filter=button(label,'filter',()=>{if(state.saving || state.status===status)return;state.status=status;loadTab();});
      filter.setAttribute('aria-pressed',String(state.status===status));filter.dataset.focusKey=`filter-${status}`;filter.disabled=state.saving;
      filters.append(filter);
    }
    panel.append(filters);
  } else if(state.tab==='rooms') panel.append(heading('신고된 해변','신고 기록이 있는 해변만 표시합니다. 전체 해변 목록은 아닙니다.'));
  else if(state.tab==='audit') panel.append(heading('운영 기록','신고 처리와 임시 조치를 시간순으로 확인합니다.'));
  if(state.loading && !state.items.length && state.tab!=='health') panel.append(loading());
  else if(state.tab==='health') {
    if(state.loading && !state.overview) panel.append(loading());else renderHealth();
  } else if(!state.items.length) {
    const messages={reports:['해당 상태의 신고가 없습니다','다른 상태를 선택하거나 새로고침해 주세요.'],rooms:['신고된 해변이 없습니다','신고 기록이 생기면 이곳에서 확인할 수 있습니다.'],audit:['아직 운영 기록이 없습니다','신고 상태 변경과 임시 조치가 이곳에 기록됩니다.']};
    panel.append(empty(...messages[state.tab]));
  } else {
    const list=node('div',`list ${state.tab==='reports'?'report-list':''}`);
    const render=state.tab==='reports'?reportCard:state.tab==='rooms'?roomCard:auditCard;
    for(const item of state.items) list.append(render(item));panel.append(list);
    if(state.cursor) {
      const more=node('div','more-wrap');const next=button(state.loading?'불러오는 중':'더 보기','secondary',()=>loadTab(true));next.disabled=state.loading || state.saving;more.append(next);panel.append(more);
    }
  }
  busy();
  if(focused) panel.querySelector(`[data-focus-key="${focused}"]`)?.focus({preventScroll:true});
}
async function loadTab(append=false) {
  if(!state.ready || state.saving || (append && state.loading)) return;
  state.loading=true;if(!append){state.items=[];state.cursor=null;}
  renderPanel();
  const tab=state.tab,status=state.status,cursor=append?state.cursor:null;
  await latest.run(async signal=>{
    const options={signal};
    const dataPromise=tab==='reports'?client.reports({status,cursor},options):tab==='rooms'?client.rooms({cursor},options):tab==='audit'?client.audit({cursor},options):Promise.resolve(null);
    const [data,overview]=await Promise.all([dataPromise,append?Promise.resolve(state.overview):client.overview(options)]);
    return {data,overview};
  },({data,overview})=>{
    state.loading=false;state.overview=overview;
    const incoming=tab==='reports'?data.reports:tab==='rooms'?data.rooms:tab==='audit'?data.entries:[];
    const seen=new Set(append?state.items.map(item=>item.id || item.roomId):[]);
    state.items=append?[...state.items,...incoming.filter(item=>!seen.has(item.id || item.roomId))]:incoming;
    state.cursor=data?.nextCursor || null;renderOverview();renderPanel();
  },error=>{
    state.loading=false;
    if(authFailure(error)){gate(error);return;}
    announce(errorText(error),true);renderPanel();
  });
}
function showSheet() {
  if(!sheet.open){dialogReturnFocus=document.activeElement;sheet.showModal();}
  $('sheet-preview').hidden=!preview;
}
function sheetBody(title,intro) {
  const body=node('div','sheet-body');const heading=node('h2','focus-anchor',title);heading.id='sheet-title';heading.tabIndex=-1;
  body.append(heading);if(intro)body.append(node('p','sheet-intro',intro));
  sheetContent.replaceChildren(body);return body;
}
function focusTitle() { requestAnimationFrame(()=> $('sheet-title')?.focus({preventScroll:true})); }
function details(rows) {
  const dl=node('dl','detail-list');for(const [label,value] of rows){const row=node('div');row.append(node('dt','',label),node('dd','',value));dl.append(row);}return dl;
}
function section(title,description) {
  const wrap=node('section','sheet-section');wrap.append(node('h3','',title));if(description)wrap.append(node('p','',description));return wrap;
}
function openReport(report) {
  roomLatest.cancel();currentDetail={type:'report',report};showSheet();renderReport(report);focusTitle();
}
function renderReport(report) {
  const body=sheetBody('신고 상세','신고 내용과 현재 상태를 확인해 주세요.');
  body.append(badge(report.status),details([['대상',report.targetNickname || '이름 없는 여행자'],['해변',roomName(report.roomId)],['신고 사유',labels.reasons[report.reason] || '기타'],['접수',date(report.createdAt)],['최근 변경',date(report.updatedAt)]]));
  body.append(button('해변과 여행자 확인','secondary full',()=>openRoom(report.roomId,report)));
  const statusSection=section('신고 처리','임시 제한을 적용해도 신고 상태는 자동으로 바뀌지 않습니다.');
  if(['pending','reviewing'].includes(report.status)) {
    const actions=node('div','action-stack');
    if(report.status==='pending') actions.append(button('검토 중으로 변경','soft',()=>openDecision(report,'reviewing')));
    actions.append(button('처리 완료로 변경','primary',()=>openDecision(report,'resolved')),button('조치 없이 종료','secondary',()=>openDecision(report,'dismissed')));statusSection.append(actions);
  } else statusSection.append(node('p','', '종료된 신고입니다. 처리 상태를 다시 열 수 없습니다.'));
  body.append(statusSection);
}
async function openRoom(roomId,report=null) {
  currentDetail={type:'room',roomId,report};showSheet();
  const body=sheetBody('해변 상세');body.append(loading('해변 정보를 불러오는 중'));focusTitle();
  await roomLatest.run(signal=>client.room(roomId,{signal}),room=>{
    currentDetail={type:'room',roomId,report,room};renderRoom(room,report);focusTitle();
  },error=>{
    if(authFailure(error)){gate(error);return;}
    const body=sheetBody('해변 정보를 확인할 수 없습니다');body.append(node('p','sheet-intro',errorText(error)),button('다시 불러오기','primary full',()=>openRoom(roomId,report)));focusTitle();
  });
}
function renderRoom(room,report) {
  const body=sheetBody(roomName(room.roomId),'조치는 이 해변에만 적용됩니다. 제한 시간과 대상을 확인해 주세요.');
  if(report)body.append(button('신고 상세로 돌아가기','secondary full',()=>openReport(report)));
  const lockActive=isActiveExpiry(room.lockedUntil);
  body.append(details([['접속 인원',`${room.connections ?? 0} / ${room.limit ?? '—'}명`],['입장 상태',lockActive?`임시 제한 · ${date(room.lockedUntil)}까지`:'입장 가능']]));
  const admission=section('해변 입장','입장 제한은 새로 들어오는 여행자에게 적용됩니다. 시간이 지나면 자동으로 해제됩니다.');
  admission.append(button(lockActive?'입장 제한 해제':'입장 임시 제한',lockActive?'secondary full':'soft full',()=>openAction({kind:lockActive?'unlock':'lock',roomId:room.roomId,report,room})));body.append(admission);
  const restrictions=(room.restrictions || []).filter(item=>isActiveExpiry(item.expiresAt));
  const people=section('여행자','공개된 이름과 임시 제한 상태를 표시합니다.');
  const players=[...(room.players || [])];
  if(report?.targetId && !players.some(player=>player.id===report.targetId))players.unshift({id:report.targetId,nickname:report.targetNickname || '신고된 여행자'});
  const seen=new Set(players.map(player=>player.id));
  for(const restriction of restrictions)if(!seen.has(restriction.targetId)){players.push({id:restriction.targetId,nickname:nickname(restriction.targetId,room)});seen.add(restriction.targetId);}
  if(!players.length)people.append(node('p','muted','현재 표시할 여행자가 없습니다.'));
  for(const person of players){
    const restriction=restrictions.find(item=>item.targetId===person.id);
    const row=node('div','person-row'),info=node('div','person-info');info.append(node('strong','',person.nickname || '이름 없는 여행자'));
    info.append(node('p',restriction?'restriction-expiry':'',restriction?`${date(restriction.expiresAt)}까지 제한`:(room.players || []).some(player=>player.id===person.id)?'해변에 표시된 여행자':'현재 접속 목록에 없음'));
    if(restriction) info.append(node('p','',labels.reasons[restriction.reason] || '안전 확보'));
    row.append(info,button(restriction?'해제':'임시 제한',restriction?'secondary':'soft',()=>openAction({kind:restriction?'release':'restrict',roomId:room.roomId,targetId:person.id,targetNickname:person.nickname || '이름 없는 여행자',report,room})));people.append(row);
  }
  body.append(people,node('p','sheet-note',`정보 확인 ${date(room.updatedAt || new Date().toISOString())}`));
}
function actionError(body,error) {
  let notice=body.querySelector('.sheet-error');if(!notice){notice=node('p','notice error sheet-error');notice.setAttribute('role','alert');body.append(notice);}notice.textContent=errorText(error);
}
function openDecision(report,status) {
  const detail={type:'decision',report,status,actionId:crypto.randomUUID()};currentDetail=detail;renderDecision(detail);focusTitle();
}
function renderDecision(detail) {
  const {report,status}=detail;
  const body=sheetBody('신고 상태 변경',`이 신고를 ‘${labels.statuses[status]}’ 상태로 변경합니다.`);
  body.append(details([['대상',report.targetNickname || '이름 없는 여행자'],['해변',roomName(report.roomId)],['변경 전',labels.statuses[report.status]],['변경 후',labels.statuses[status]]]));
  if(status!=='reviewing')body.append(node('p','scope-note','종료한 신고의 처리 상태는 다시 열 수 없습니다. 여행자 제한 상태는 별도로 유지됩니다.'));
  const actions=node('div','action-stack');
  const submit=button('상태 변경 확인','primary',async()=>{
    if(state.saving)return;state.saving=true;busy();submit.disabled=true;cancel.disabled=true;submit.textContent='변경하는 중';
    try{
      const result=await client.updateReport(report.id,{actionId:detail.actionId,status});
      const updated=mergeReportUpdate(report,result);state.saving=false;currentDetail={type:'report',report:updated};renderReport(updated);focusTitle();busy();
      announce(`신고를 ‘${labels.statuses[status]}’ 상태로 변경했습니다.`);await loadTab();
    }catch(error){
      state.saving=false;busy();if(authFailure(error)){gate(error);return;}
      submit.disabled=false;cancel.disabled=false;submit.textContent='같은 요청 다시 시도';actionError(body,error);
    }
  });
  const cancel=button('돌아가기','secondary',()=>openReport(report));actions.append(submit,cancel);body.append(actions);
}
function openAction(input) {
  const detail={...input,type:'action',actionId:crypto.randomUUID(),durationMinutes:15,reason:['release','unlock'].includes(input.kind)?'review-complete':'safety'};
  currentDetail=detail;renderAction(detail);focusTitle();
}
function selectField(id,label,options,value,onChange) {
  const wrap=node('div','form-field'),labelEl=node('label','',label),select=node('select');labelEl.htmlFor=id;select.id=id;
  for(const [key,text] of options){const option=node('option','',text);option.value=key;select.append(option);}select.value=String(value);select.addEventListener('change',()=>onChange(select.value));wrap.append(labelEl,select);return wrap;
}
function renderAction(detail) {
  const {kind,roomId,targetNickname,report,room}=detail;
  const temporary=['restrict','lock'].includes(kind);
  const body=sheetBody(labels.actions[kind],temporary?'적용할 대상·시간·사유를 확인해 주세요.':'해제할 대상과 사유를 확인해 주세요.');
  const target=node('div','confirmation-target');target.append(node('span','eyebrow','조치 대상'),node('strong','',targetNickname || roomName(roomId)),node('p','',targetNickname?roomName(roomId):'이 해변의 새로운 입장'));
  body.append(target);
  if(temporary)body.append(selectField('action-duration','제한 시간',[['15','15분'],['60','1시간'],['1440','24시간']],detail.durationMinutes,value=>{detail.durationMinutes=Number(value);}));
  const reasons=temporary?[['safety','안전 확보'],['spam','스팸'],['inappropriate-name','부적절한 이름'],['blocking','이동 방해']]:[['review-complete','검토 완료'],['safety','안전 확보']];
  body.append(selectField('action-reason','조치 사유',reasons,detail.reason,value=>{detail.reason=value;}));
  body.append(node('p','scope-note',temporary?'이 해변에서만 적용되며, 정한 시간이 지나면 자동으로 해제됩니다. 운영 화면에서 먼저 해제할 수도 있습니다.':'이 해변에 적용된 임시 제한을 해제합니다. 신고 처리 상태는 바뀌지 않습니다.'));
  const actions=node('div','action-stack');
  const submit=button(temporary?'임시 제한 적용':'제한 해제 확인',temporary?'primary':'soft',async()=>{
    if(state.saving)return;
    // Freeze the original reviewed payload after any uncertain response. A retry
    // must use the same actionId AND payload, even if a prior write succeeded.
    detail.payload ||= {actionId:detail.actionId,roomId,kind,reason:detail.reason,...(detail.targetId?{targetId:detail.targetId}:{}),...(temporary?{durationMinutes:detail.durationMinutes}:{}),...(report?.id?{reportId:report.id}:{})};
    state.saving=true;busy();submit.disabled=true;cancel.disabled=true;submit.textContent='반영하는 중';body.querySelectorAll('select').forEach(select=>select.disabled=true);
    try{
      await client.action(detail.payload);state.saving=false;busy();
      announce(temporary?'임시 제한을 적용했습니다. 신고 상태는 별도로 변경해 주세요.':'임시 제한을 해제했습니다.');
      await openRoom(roomId,report);await loadTab();
    }catch(error){
      state.saving=false;busy();if(authFailure(error)){gate(error);return;}
      submit.disabled=false;cancel.disabled=false;submit.textContent='같은 요청 다시 시도';actionError(body,error);
    }
  });
  const cancel=button('돌아가기','secondary',()=>{currentDetail={type:'room',roomId,room,report};renderRoom(room,report);focusTitle();});actions.append(submit,cancel);body.append(actions);
}
function closeSheet() {
  if(state.saving)return;roomLatest.cancel();currentDetail=null;sheet.close();
}
$('close-sheet').addEventListener('click',closeSheet);
sheet.addEventListener('cancel',event=>{if(state.saving)event.preventDefault();else roomLatest.cancel();});
sheet.addEventListener('close',()=>{
  roomLatest.cancel();currentDetail=null;
  if(dialogReturnFocus?.isConnected)dialogReturnFocus.focus({preventScroll:true});else document.querySelector(`[data-tab="${state.tab}"]`)?.focus({preventScroll:true});
});
document.querySelectorAll('[data-tab]').forEach(tab=>tab.addEventListener('click',()=>{
  if(state.saving || state.tab===tab.dataset.tab)return;
  state.tab=tab.dataset.tab;
  document.querySelectorAll('[data-tab]').forEach(item=>item.toggleAttribute('aria-current',false));tab.setAttribute('aria-current','page');
  announce('');loadTab();
}));
$('refresh').addEventListener('click',()=>{if(!state.loading && !state.saving){announce('');loadTab();}});
$('preview-banner').hidden=!preview;
if(preview)$('operator-label').textContent='예시 화면';
async function start() {
  try {
    const session=await client.session();
    if(session?.authenticated!==true)throw new AdminError('admin_auth_required',401);
    state.ready=true;$('gate').hidden=true;$('workspace').hidden=false;renderOverview();await loadTab();
  } catch(error) { gate(error); }
}
start();
