import * as THREE from './vendor/three.module.js';
import { createOseyWorld } from './world.js';
import { setSeaLoading } from './loading-state.js';
import { bindSeaControls, bindSeaEmotePopover, bindSeaJumpButton } from './controls.js';
import { EMOTES, emoteById } from './harbor-actions.js';
import { createLazyOseyAvatarLibrary } from './avatar-library.js';
import { createHarborAudio } from './audio.js';
import { createSeaPoseSender, resolveSeaPoseCorrection } from './pose-transport.js';
import { BEACH_LIFE_COPY } from './beach-life.js';
import {createSkippingGame} from './skipping-ui.js';
import { BADGES, QUICK_PHRASES, badgeById, phraseById, badgeForGuest } from './social-actions.js';
import { createMiningController, miningBoatFields, publicBoatEffect } from './mining-ui.js';
import { createDockGuidance } from './dock-guidance.js';
import { createBitcoinMuseum, museumSectionForExhibit } from './bitcoin-museum.js';
import { COMPACT_HUD_QUERY, mobileContextAction } from './mobile-hud.js';
import { createConnectionWatchdog, createSocialVisibility } from './connection-health.js';
import { HARBOR_JOURNEY_COPY, EXPLORE_DESTINATIONS, createArrivalGuidance, createFriendGreetingObjective } from './harbor-journey.js';
import { REPORT_REASONS, createGuestReporter } from './reporting.js';
import { createSeaApi } from './api-client.js';
import { createSeaExitGuard } from './exit-guard.js';
import { createPanelScope } from './panel-scope.js';
import { bindOverlayViewport } from './overlay-viewport.js';
import { renderParkFlow } from './park-flow.js';
import { BLOCK_VERIFICATION_NODES, blockVerificationNode, nearbyBlockVerificationNode, readBlockVerification } from './block-verification.js';
import { isMeetInviteToken } from './meet-invite.js';
import { createBoatRepliesUi, getBoatReplyToken } from './boat-replies-ui.js';
import { eveningSchedule, isAtEveningLookout } from './evening-event.js';
import { renderEveningPanel } from './evening-ui.js';
import { createHarborMap } from './harbor-map.js';
import { SLED_COURSE_REVISION, SLED_RACE } from './sled-race.js';
import { bindSledSteering } from './sled-controls.js';
import { createSledPrediction } from './sled-prediction.js';
import { formatRecoveryBackup, parseRecoveryBackup, restoreRecoveryBackup } from './recovery-backup.js';
import { isImeKeyEvent } from './ime-key.js';
import { createPhotoBooth } from './photo-booth.js';
import { isSledChallengeToken, readSledRecord, readSledChallenge } from './sled-records.js';
import { renderSledRecords, formatSledRecordTime } from './sled-records-ui.js';
import { readWardrobeState, readWardrobeAppearance, renderWardrobe } from './wardrobe.js';
import { createSledInboxController, renderSledInbox } from './sled-inbox.js';
import { readSeaEntryIntent, resolveSeaArrival } from './entry-intent.js';
import { renderExploreMenu } from './explore-menu.js';
import { createReturnSummary } from './return-summary.js';
import { chooseParkViewport } from './park-viewport.js';

const root = document.getElementById('sea-app');
const overlayViewport = bindOverlayViewport({root});
const $ = selector => root.querySelector(selector);
const SLED_UPDATE_NOTICE = '새 썰매 코스를 이용하려면, 페이지를 새로고침해 주세요.';
const chrome = $('#sea-chrome');
const cover = $('#sea-sheet-cover');
const sheetBody = $('#sea-sheet-body');
const sheetFooter = $('#sea-sheet-footer');
const sheetTitle = $('#sea-sheet-title');
const contextButton = $('#sea-context-button');
const jumpButton = $('#sea-jump-button');
const runButton = $('#sea-run-button');
const emoteButton = $('#sea-emote-button');
const emotePopover = $('#sea-emote-popover');
const chatButton = $('#sea-chat-button');
const chatPopover = $('#sea-chat-popover');
const sledHud = $('#sea-sled-controls');
const palette = {
  blue: { label: '오세이 블루', hex: '#1755e8' },
  cream: { label: '아이보리', hex: '#ead8ae' },
  mint: { label: '민트', hex: '#8fbcb0' },
  rose: { label: '로즈', hex: '#d5a8a7' },
};
const greetings = { rest: '잠깐 같이 걸을래?', work: '오늘도 수고했어', quiet: '아무 말 없이 쉬어도 돼' };
const beachFeedback={volleyball:'공이 모래 위로 굴러가요.',dog:'강아지가 반가워하며 귀를 쫑긋해요.',crab:'꽃게가 집게발로 인사해요.',sandcastle:'모래성이 조금 무너졌어요.',bonfire:'모닥불 곁에서 잠시 쉬어 가요.'};
const entryIntent = readSeaEntryIntent(location);
const requestedRoom = entryIntent.requestedRoom;
let pendingReply = entryIntent.invitationKind === 'reply' ? entryIntent.replyToken : null;
let pendingSkipping = entryIntent.invitationKind === 'skip' ? entryIntent.skippingToken : null;
let pendingSledChallenge = entryIntent.invitationKind === 'sled' ? entryIntent.sledToken : null;
let invited = entryIntent.invitationKind !== null;
let pendingMeet = entryIntent.invitationKind === 'meet' ? entryIntent.meetToken : null;
let meetInvite = null, meetRequest = null, meetTimer, meetExpiryTimer;
let meetLinkSelected = false;
let blockVerification = null, verificationExpiry, verifyingNode = null, verifyTimer;
const profileKey = 'osey.sea.profile.v1';
const atmosphereKey = 'osey.sea.atmosphere.v1';
const atmospheres = { day: '낮', sunset: '노을', night: '밤' };
let world, avatarLibrary, me, roomId, homeRoomId, socket, socketEpoch = 0, snapshotEpoch = -1, reconnectTimer, heartbeat, reconnectAttempt = 0;
let ready = false, connected = false, destroyed = false, panel = null, selectedId = null, lastFocus = null;
let exploreCategory = 'places', returnSummary = null, parkViewportFrame = 0;
let evening = { schedule: eveningSchedule(), waitingUntil: null, memories: [] };
let eveningBusy = false, eveningError = '', eveningView = null, eveningTimer, eveningRevision = 0;
const panelScope = createPanelScope();
let exitGuard = null;
function exitOpen(){return exitGuard?.isOpen()===true;}
function worldControlsLocked(){return Boolean(panel)||Boolean(travelRequest)||sledLocked()||skippingOpen()||photoOpen()||exitOpen()||!cameraPopover.hidden;}
let travelRequest=null,travelTimer,skippingGame,skippingRefreshTimer;
let photoBooth;
let sledBest = null, sledChallenge = null, sledRecordsBusy = false, sledRecordsError = '', sledRecordsRevision = 0;
let sledInbox;
let wardrobeState = readWardrobeState(null), wardrobeBusy = false, wardrobeError = '', wardrobeRevision = 0;
const wardrobeAppearances = new Map();
function photoOpen(){return photoBooth?.isOpen() === true;}
let sledRace = null, sledLobby = null, sledRequest = null, sledWatching = false, sledResult = null;
let sledRequestTimer, sledExpiryTimer, sledClockTimer, sledClockStart, sledLastStartedAt = -Infinity, sledLastResultAt = -Infinity;
function ownSled() { return sledRace?.riders.some(rider => rider.playerId === me?.id) === true; }
function waitingForSled() { return Boolean(sledLobby?.waitingId && sledLobby.waitingId === me?.id); }
function sledLocked() { return Boolean(sledRequest) || waitingForSled() || ownSled(); }
function skippingOpen(){return skippingGame?.isOpen()===true;}
let guestReporter = null, reportTarget = null, selectedPlayerSnapshot = null;
let lastModerationNotice = null;
let moderationState = { canJoin: true, restrictedUntil: null, lockedUntil: null };
let museumView = null, arrivalGuidance = null, recoveryBackup = null, roomCapacity = null, justRecovered = false;
let needsFirstStep = false;
const qualityKey = 'osey.sea.quality.v1';
const museumKey = 'osey.sea.museum-bookmark.v1';
let qualityMode = 'auto';
try { const saved = localStorage.getItem(qualityKey); if (['auto','clear','save'].includes(saved)) qualityMode = saved; } catch {}
const connectionWatchdog = createConnectionWatchdog();
let socialVisibility = createSocialVisibility();
const friendObjective = createFriendGreetingObjective();
function showArrivalGuidance() { const hint = arrivalGuidance?.take({ profileReady: hasChosenProfile() }); if (hint) tell(hint.message); }
function dismissFirstStep() { needsFirstStep = false; $('#sea-first-step').hidden = true; }
function selectExploreCategory(category) {
  if (panel !== 'explore' || destroyed || document.hidden || !['places', 'play', 'settings'].includes(category)) return;
  exploreCategory = category;
  renderPanel();
  sheetBody.scrollTop = 0;
  sheetBody.querySelector('#sea-explore-category-' + category)?.focus({ preventScroll: true });
}
function returnSummaryBlocked() {
  return !ready || destroyed || document.hidden || worldControlsLocked() || !chatPopover.hidden || !emotePopover.hidden
    || stargazing || Boolean(eveningView) || avatarAction !== 'idle'
    || ['starting', 'active', 'finishing'].includes(root.dataset.mining)
    || Boolean(pendingMeet || pendingReply || pendingSkipping || pendingSledChallenge);
}
function refreshReturnSummary() {
  const card = $('#sea-return-summary');
  if (!card || !returnSummary) return;
  const focused = card.contains(document.activeElement) ? document.activeElement : null;
  const state = returnSummary.getState({ blocked: returnSummaryBlocked() });
  card.hidden = !state.visible;
  if (!state.visible) return;
  $('#sea-return-title').textContent = state.title;
  $('#sea-return-message').textContent = state.message;
  card.querySelectorAll('[data-return-action]').forEach(node => {
    const item = state.actions.find(item => item.action === node.dataset.returnAction);
    node.hidden = !item;
    if (item) node.textContent = item.label;
  });
  if (focused?.hidden) (card.querySelector('[data-return-action]:not([hidden])') || card.querySelector('.sea-return-summary-close')).focus({ preventScroll: true });
}
function dismissReturnSummary() {
  returnSummary?.dismiss();
  $('#sea-return-summary').hidden = true;
}
function openReturnSummaryAction(action) {
  const state = returnSummary?.getState({ blocked: returnSummaryBlocked() });
  if (!state?.visible || !state.actions.some(item => item.action === action)) return;
  const opener = action === 'boat-replies' ? $('.sea-header-actions [data-action="fleet"]') : $('#sea-mobile-menu');
  dismissReturnSummary();
  if (action === 'boat-replies') openPanel('boat-replies', null, opener);
  else if (action === 'sled-inbox') openSledInbox(opener);
  else if (action === 'sled-records') void openSledRecords(null, opener);
}
function changeParkOverview(active) {
  root.dataset.miningOverview = String(active);
  const overview = $('#sea-mine-overview');
  overview.hidden = !active && zone !== 'mine';
  overview.textContent = active ? '캐릭터 시점' : '전체 보기';
  overview.setAttribute('aria-label', active ? '캐릭터 시점으로 돌아가기' : '달빛파크 전체 보기');
  refreshMobileAction(); scheduleParkViewport();
}
function scheduleParkViewport() {
  if (parkViewportFrame || !world || destroyed || root.dataset.miningOverview !== 'true') return;
  parkViewportFrame = requestAnimationFrame(() => {
    parkViewportFrame = 0;
    if (!world || destroyed || root.dataset.miningOverview !== 'true') return;
    const viewport = $('#sea-world').getBoundingClientRect();
    const obstacles = [...root.querySelectorAll('.sea-brand,.sea-header-actions,.sea-place-stack,.sea-zone-line,.sea-destination-nav,.sea-scene-settings,.sea-room-pill,.sea-park-flow,.sea-mining-card,.sea-walk-wrap,.sea-context-wrap,.sea-desktop-reset,#sea-return-camera')]
      .filter(node => node.getClientRects().length).map(node => node.getBoundingClientRect())
      .filter(rect => rect.width > 0 && rect.height > 0)
      .map(rect => ({ left: rect.left - viewport.left, right: rect.right - viewport.left, top: rect.top - viewport.top, bottom: rect.bottom - viewport.top }));
    world.setParkSafeRect(chooseParkViewport({ width: viewport.width, height: viewport.height, obstacles }));
  });
}
function hiddenKey() { return 'osey.sea.hidden.v1.' + roomId; }
function loadSocialVisibility() { try { socialVisibility = createSocialVisibility(JSON.parse(localStorage.getItem(hiddenKey()) || '[]')); } catch { socialVisibility = createSocialVisibility(); } }
function saveSocialVisibility() { try { localStorage.setItem(hiddenKey(), JSON.stringify(socialVisibility.ids())); } catch {} }
function readMuseumBookmark() { try { return JSON.parse(localStorage.getItem(museumKey) || 'null'); } catch { return null; } }
function saveMuseumBookmark(value) { try { localStorage.setItem(museumKey, JSON.stringify(value)); } catch {} }
let nearDock = false, zone = 'shore', saving = false, toastTimer, greeting = 'rest', paperColor = 'cream';
let profileDraft, chosenProfileId;
let composeDraft = { text: '', useMiningGlow: false };
let pendingBoatLaunch = null;
const dockGuidance = createDockGuidance({ onOpen: intent => openCompose(intent) });
const poseSender=createSeaPoseSender({getSocket:()=>socket,isVisible:()=>!document.hidden&&!destroyed&&!travelRequest});
let avatarAction = 'idle', activeEmote = null, emoteMenu;
let keyboardRunning = false, mobileRunning = false, moveHeld = false;
let atmosphere = 'sunset';
let lastQuickChatAt = -Infinity, quickChatTimer;
let stargazing=false;
const cameraPopover=$('#sea-camera-popover');
const cameraMenuButton=$('#sea-camera-menu-button');
function focusHudControl(control) {
  (control.getClientRects().length ? control : $('#sea-mobile-menu')).focus({ preventScroll: true });
}
function closeCameraMenu() {
  const wasOpen = !cameraPopover.hidden;
  cameraPopover.hidden = true;
  cameraMenuButton.setAttribute('aria-expanded', 'false');
  if (wasOpen) { world?.setControlsLocked(worldControlsLocked()); resumeIncomingExperienceSoon(); }
  return wasOpen;
}
function changeStargazing(active) {
  stargazing = Boolean(active);
  root.dataset.stargazing = String(stargazing);
  $('#sea-sky-view').hidden = !stargazing;
  closeCameraMenu(); closeChatMenu(); emoteMenu?.close();
  if (stargazing) { dismissReturnSummary(); $('#sea-sky-exit').focus({ preventScroll: true }); }
  else {
    focusHudControl($('#sea-star-button'));
    resumeIncomingExperienceSoon();
  }
}
function toggleStargazing(){if(!ready||panel||exitOpen()||skippingOpen()||root.dataset.photo==='true'||sledLocked()||document.hidden||destroyed)return;endEveningView();suppressDockGuidance();mining.cancel();stopWalking();if(!world.setStargazing(!stargazing))tell('착지한 뒤에 별을 볼 수 있어요.');}
try { const saved = localStorage.getItem(atmosphereKey); if (Object.hasOwn(atmospheres, saved)) atmosphere = saved; } catch {}
let controls;
const finePointer = matchMedia('(min-width: 600px) and (hover: hover) and (pointer: fine)');
const compactHud = matchMedia(COMPACT_HUD_QUERY);
const shortTouchLandscape = matchMedia('(orientation: landscape) and (max-height: 500px) and (pointer: coarse)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const brandLink = $('.sea-brand');
function refreshBrandLink() {
  brandLink.setAttribute('aria-label', compactHud.matches ? '달빛별모래 메뉴' : '오세이 홈으로');
  if (compactHud.matches) brandLink.setAttribute('aria-haspopup', 'dialog');
  else brandLink.removeAttribute('aria-haspopup');
}
compactHud.addEventListener('change', refreshBrandLink);
refreshBrandLink();
function mobileOverlayOpen() { return compactHud.matches && (!cameraPopover.hidden || !chatPopover.hidden || !emotePopover.hidden); }
function refreshMobileAction(context = getInteraction()) {
  root.dataset.contextAction = String(mobileContextAction(context.type, { travelling: dockGuidance.isWalkingToDock(), mining: ['starting', 'active', 'finishing'].includes(root.dataset.mining), overview: root.dataset.miningOverview === 'true' }));
}
const publicBoats = new Map();
const ownRecords = new Map();
const players = new Map();
let unreadReplyCount = 0, replyNoticeRevision = 0, replyNoticeStatus = 'pending';
const harborAudio = createHarborAudio({ onStateChange: refreshSoundState });
const volumeKey = 'osey.sea.volume.v1';
let soundSwitchPending = false;
try { const value = Number(localStorage.getItem(volumeKey)); if (localStorage.getItem(volumeKey) !== null && Number.isFinite(value)) harborAudio.setVolume(Math.max(0, Math.min(1, value))); } catch {}
refreshSoundState(false);

function refreshSoundState(enabled) {
  root.dataset.sound = enabled ? 'on' : 'off';
  for (const node of root.querySelectorAll('[data-action="sound"]')) {
    node.setAttribute('aria-pressed', String(enabled));
    node.setAttribute('aria-label', enabled ? '소리 끄기' : '소리 켜기');
    if (node.id !== 'sea-sound-button') node.textContent = enabled ? '소리 끄기' : '소리 켜기';
  }
  $('#sea-sound-label').textContent = enabled ? '소리 켜짐' : '소리 끔';
}
async function toggleSound() {
  if (soundSwitchPending) return;
  soundSwitchPending = true;
  root.querySelectorAll('[data-action="sound"]').forEach(node => { node.disabled = true; });
  const enable = !harborAudio.isEnabled();
  try {
    const result = await harborAudio.setEnabled(enable);
    if (destroyed) return;
    refreshSoundState(harborAudio.isEnabled());
    if (enable && !result) tell('소리를 재생하지 못했어요. 소리 버튼을 다시 눌러 주세요.');
    else announce(result ? '소리를 켰어요.' : '소리를 껐어요.');
  } finally {
    soundSwitchPending = false;
    root.querySelectorAll('[data-action="sound"]').forEach(node => { node.disabled = false; });
  }
}

const errorCopy = {
  session_required: '비회원 기록을 불러오지 못했어요. 새로고침하고 다시 연결해주세요.',
  room_full: '지금 이 해변에 자리가 부족해요. 잠시 후 다시 들어와 주세요.',
  boat_limit: '이 해변에 보관할 수 있는 배가 가득 찼어요. 필요 없는 내 배를 지우고 다시 띄워 주세요.',
  invalid_nickname: '이름은 보이는 글자로 1~16자 이내로 적어 주세요.',
  invalid_text: '배에 담을 마음은 80자 이내로 적어 주세요.',
  invalid_room: '해변 주소를 확인해 주세요. 초대 링크를 다시 열어 주세요.',
  invalid_gender: '캐릭터를 다시 선택해 주세요.',
  invalid_color: '색을 다시 선택해 주세요.',
  invalid_badge: '이름표의 그림을 다시 선택해 주세요.',
  boat_not_found: '이 배를 찾을 수 없거나 내 배가 아니에요.',
  origin_rejected: '같은 오세이 주소에서 다시 연결해주세요.',
  temporarily_restricted: '이 해변의 이용이 잠시 제한됐어요. 연결 상태에서 제한 시간을 확인해 주세요.',
  room_locked: '이 해변은 잠시 입장을 제한하고 있어요. 잠시 뒤 다시 접속해 주세요.',
  report_rate_limited: '신고를 여러 번 보내셨어요. 잠시 뒤 다시 시도해 주세요.',
  report_capacity: '지금은 신고를 더 접수할 수 없어요. 잠시 뒤 다시 시도해 주세요.',
  report_limit: '지금은 신고를 더 접수할 수 없어요. 잠시 뒤 다시 시도해 주세요.',
  report_unavailable: '신고함에 연결하지 못했어요. 같은 요청으로 다시 시도해 주세요.',
  report_mismatch: '신고 내용을 다시 확인해 주세요. 창을 닫고 다시 열어 주세요.',
  invalid_report: '신고 대상과 사유를 다시 확인해 주세요.',
  guest_not_found: '이 여행자의 기록을 찾을 수 없어요.',
  recovery_invalid: '복구 코드를 확인해 주세요. 이미 사용했거나 유효기간이 지났을 수 있어요.',
  recovery_rate_limited: '복구 시도가 많아요. 잠시 후 다시 시도해 주세요.',
  recovery_target_not_empty: '이 브라우저에 이미 기록이 있어요. 기록이 없는 다른 브라우저에서 복구해 주세요.',
  mining_not_ready: '아직 확인이 끝나지 않았어요. 바위 가까이에서 다시 시도해 주세요.',
  mining_site_required: '채굴 바위 가까이에서 다시 시도해 주세요.',
  mining_live_required: '해변과 다시 연결된 뒤 채굴 바위를 눌러 주세요.',
  mining_pose_required: '바위 앞에 도착한 뒤 다시 시도해 주세요.',
  mining_action_mismatch: '채굴을 멈췄어요. 바위를 누르면 다시 시작할 수 있어요.',
  mining_reward_unavailable: '채굴의 빛을 다시 확인해 주세요. 빛을 담지 않고도 배를 띄울 수 있어요.',
  boat_launch_mismatch: '저장할 내용이 바뀌었어요. 내용을 확인한 뒤 다시 눌러 주세요.',
  boat_launch_deleted: '이 요청으로 저장했던 종이배는 이미 지웠어요.',
  evening_closed: '저녁 바다가 열리는 시간에 다시 와 주세요.',
  evening_distance: '전망대에서 멈춘 뒤 다시 눌러 주세요.',
  evening_live_required: '해변에 다시 연결한 뒤 함께 기록할 수 있어요.',
  invalid_mining_action: '채굴 바위를 눌러 다시 시작해 주세요.',
  invalid_sled_action: '썰매 기록 메뉴를 다시 열어 주세요.',
  sled_record_missing: '완주 기록을 남긴 뒤 도전 링크를 만들 수 있어요.',
  sled_challenge_missing: '도전 기록을 찾을 수 없어요. 링크를 확인해 주세요.',
  sled_challenge_expired: '도전 링크가 만료됐어요. 새 링크를 받아 주세요.',
  sled_challenge_limit: '만든 도전 링크가 많아요. 기존 링크를 공유해 주세요.',
  invalid_wardrobe_action: '꾸미기 메뉴에서 선물을 다시 골라 주세요.',
  wardrobe_item_locked: '아직 받지 않은 선물이에요. 표시된 활동을 마쳐 주세요.',
  wardrobe_rate_limited: '꾸미기를 바꾸는 중이에요. 잠시 뒤 다시 눌러 주세요.',
};
class ApiError extends Error {
  constructor(code, status) { super(errorCopy[code] || '처리하지 못했어요. 잠시 후 다시 시도해주세요.'); this.code = code; this.status = status; }
}
const api = createSeaApi({ createApiError: (code, status) => new ApiError(code, status) });

function roomPath(suffix = '') { return '/api/sea/rooms/' + encodeURIComponent(roomId) + suffix; }
function initializeSledInbox() {
  if (sledInbox) return;
  sledInbox = createSledInboxController({
    request: body => api(roomPath('/sled'), body ? { method: 'POST', body } : {}),
    onChange: state => {
      returnSummary?.update({ sled: state.status === 'ready' ? { status: 'ready', count: state.inbox.unreadCount } : { status: state.status } });
      refreshReturnSummary();
      refreshSledInboxBadge();
      if (panel === 'sled-inbox') renderPanel();
    },
    onNotice: () => {
      if (ready && !destroyed && !document.hidden && !panel && !worldControlsLocked() && avatarAction === 'idle') tell('친구의 썰매 도전 결과가 도착했어요. 메뉴의 도전 결과함에서 확인해 보세요.');
    },
  });
}
function sledInboxLabel() {
  const count = sledInbox?.getState().inbox.unreadCount || 0;
  return '도전 결과함' + (count ? ' · 새 결과 ' + count + '개' : '');
}
function refreshSledInboxBadge() {
  const count = sledInbox?.getState().inbox.unreadCount || 0;
  const badge = $('#sea-sled-inbox-badge');
  if (badge) { badge.hidden = count === 0; badge.textContent = count ? String(count) : ''; }
  root.dataset.sledUnread = String(count > 0);
  const labels = ['장소와 설정'];
  if (root.dataset.miningGlow === 'true') labels.push('채굴의 빛 보유');
  if (count) labels.push('새 도전 결과 ' + count + '개');
  $('#sea-mobile-menu')?.setAttribute('aria-label', labels.join(', '));
  root.querySelectorAll('[data-action="sled-inbox"]').forEach(node => { node.textContent = sledInboxLabel(); });
}
function openSledInbox(opener = document.activeElement) {
  if (!ready || photoOpen() || sledLocked() || skippingOpen() || exitOpen()) return;
  initializeSledInbox(); openPanel('sled-inbox', null, opener);
  if (panel === 'sled-inbox') void sledInbox.load();
}
async function counterSledResult(id, version) {
  if (!ready || panel !== 'sled-inbox' || document.hidden || destroyed || photoOpen() || exitOpen() || sledLocked() || skippingOpen()) return;
  if (!connected || snapshotEpoch !== socketEpoch) { tell('해변에 다시 연결한 뒤 도전해 주세요.'); return; }
  const isCurrent = panelScope.capture(), epoch = socketEpoch;
  const challenge = await sledInbox.counter(id, version);
  if (!challenge || !isCurrent() || panel !== 'sled-inbox' || document.hidden || destroyed || !connected || epoch !== socketEpoch || snapshotEpoch !== socketEpoch) return;
  if (challenge.expiresAt <= Date.now()) { showInlineError('도전 링크가 만료됐어요. 결과를 다시 불러와 주세요.'); return; }
  closePanel(false); clearSledChallengeUrl();
  go('sled', { sledChallengeToken: challenge.token });
}

let wardrobeUpdates = 0;
function pruneWardrobeAppearances() {
  const keep = new Set([me?.id, ...players.keys(), ...[...publicBoats.values()].map(boat => boat.ownerId)]);
  let changed = false;
  for (const id of wardrobeAppearances.keys()) if (!keep.has(id)) { wardrobeAppearances.delete(id); changed = true; }
  return changed;
}
function applyWardrobeSnapshot(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  wardrobeUpdates++;
  wardrobeAppearances.clear();
  for (const [id, appearance] of Object.entries(value)) wardrobeAppearances.set(id, readWardrobeAppearance(appearance));
  if (me?.id && Object.hasOwn(value, me.id)) wardrobeState = { ...wardrobeState, equipped: readWardrobeAppearance(value[me.id]) };
  pruneWardrobeAppearances();
  world?.setWardrobe?.(Object.fromEntries(wardrobeAppearances));
  // Public equipment is current immediately; fetch private earned inventory
  // after reconnecting so missed grants and other-device changes also recover.
  void loadWardrobe();
}
function applyOwnWardrobe(value, { fromSocket = false, notify = true } = {}) {
  if (fromSocket) wardrobeUpdates++;
  const previous = wardrobeState.unlocked;
  wardrobeState = readWardrobeState(value);
  if (me?.id) wardrobeAppearances.set(me.id, wardrobeState.equipped);
  world?.setWardrobe?.(Object.fromEntries(wardrobeAppearances));
  if (panel === 'wardrobe') renderPanel();
  if (notify && !panel && !photoOpen() && wardrobeState.unlocked.some(id => !previous.includes(id))) tell('새 꾸미기 선물을 받았어요. 메뉴의 내 꾸미기에서 골라 보세요.');
}
async function loadWardrobe() {
  const revision = ++wardrobeRevision, updates = wardrobeUpdates;
  wardrobeBusy = true; wardrobeError = '';
  if (panel === 'wardrobe') renderPanel();
  try {
    const value = await api(roomPath('/wardrobe'));
    if (revision === wardrobeRevision && !destroyed && updates === wardrobeUpdates) applyOwnWardrobe(value, { notify: false });
  } catch (error) {
    if (revision === wardrobeRevision && updates === wardrobeUpdates) wardrobeError = error.message;
  } finally {
    if (revision === wardrobeRevision) { wardrobeBusy = false; if (panel === 'wardrobe') renderPanel(); }
  }
}
async function equipWardrobe(slot, itemId) {
  if (wardrobeBusy || panel !== 'wardrobe') return;
  const revision = ++wardrobeRevision, updates = wardrobeUpdates;
  wardrobeBusy = true; wardrobeError = ''; renderPanel();
  try {
    const value = await api(roomPath('/wardrobe/equip'), { method: 'POST', body: { slot, itemId } });
    if (revision === wardrobeRevision && !destroyed && updates === wardrobeUpdates) applyOwnWardrobe(value, { notify: false });
  } catch (error) {
    if (revision === wardrobeRevision && updates === wardrobeUpdates) wardrobeError = error.message;
  } finally {
    if (revision === wardrobeRevision) { wardrobeBusy = false; if (panel === 'wardrobe') renderPanel(); }
  }
}
function clearSledChallengeUrl() {
  pendingSledChallenge = null;
  const url = new URL(location.href);
  if (url.searchParams.has('sled')) { url.searchParams.delete('sled'); history.replaceState(history.state, '', url); }
}
function applySledBest(value) {
  const best = readSledRecord(value);
  // Room bests improve only. A delayed request or another tab's older event
  // cannot replace the newest validated ride already shown on this page.
  if (!best || (sledBest && best.timeMs >= sledBest.timeMs)) return;
  sledBest = best;
}
async function openSledRecords(token = null, opener = document.activeElement) {
  if (!ready || photoOpen() || sledLocked() || skippingOpen() || exitOpen()) return;
  sledChallenge = null; sledRecordsError = ''; sledRecordsBusy = true;
  const revision = ++sledRecordsRevision;
  openPanel('sled-records', token, opener);
  if (panel !== 'sled-records') return;
  try {
    const [records, opened] = await Promise.all([
      api(roomPath('/sled')),
      token ? api(roomPath('/sled'), { method: 'POST', body: { action: 'open-challenge', token } }) : Promise.resolve(null),
    ]);
    if (revision !== sledRecordsRevision || destroyed) return;
    applySledBest(records.best);
    sledInbox?.sync(records.inbox);
    sledChallenge = opened ? readSledChallenge(opened.challenge) : null;
    if (token && !sledChallenge) throw new Error('도전 기록을 확인하지 못했어요. 새 링크를 받아 주세요.');
  } catch (error) {
    if (revision === sledRecordsRevision) sledRecordsError = error.message;
  } finally {
    if (revision === sledRecordsRevision) { sledRecordsBusy = false; if (panel === 'sled-records') renderPanel(); }
  }
}
async function createSledChallenge() {
  if (sledRecordsBusy || panel !== 'sled-records') return;
  const revision = ++sledRecordsRevision;
  sledRecordsBusy = true; sledRecordsError = ''; renderPanel();
  try {
    const value = await api(roomPath('/sled'), { method: 'POST', body: { action: 'create-challenge' } });
    if (revision !== sledRecordsRevision || destroyed) return;
    sledChallenge = readSledChallenge(value.challenge);
    if (!sledChallenge) throw new Error('도전 링크를 만들지 못했어요. 다시 눌러 주세요.');
  } catch (error) {
    if (revision === sledRecordsRevision) sledRecordsError = error.message;
  } finally {
    if (revision === sledRecordsRevision) { sledRecordsBusy = false; if (panel === 'sled-records') renderPanel(); }
  }
}
function sledChallengeUrl() {
  if (!sledChallenge || sledChallenge.expiresAt <= Date.now()) return null;
  const url = new URL('/sea', location.origin);
  url.searchParams.set('room', roomId); url.searchParams.set('sled', sledChallenge.token);
  return url.href;
}
async function shareSledChallenge(native = false) {
  const url = sledChallengeUrl();
  if (!url || panel !== 'sled-records') return;
  try {
    if (native && navigator.share) await navigator.share({ title: '달빛별모래 썰매 도전', text: '내 썰매 기록에 도전해 볼래?', url });
    else { await navigator.clipboard.writeText(url); tell('썰매 도전 링크를 복사했어요.'); }
  } catch (error) {
    if (error.name === 'AbortError' || panel !== 'sled-records') return;
    const input = $('#sea-sled-challenge-link'); input?.focus(); input?.select();
    showInlineError('링크를 길게 눌러 복사해 주세요.');
  }
}
function startSledChallenge() {
  if (!sledChallenge || sledRecordsBusy) return;
  if (sledChallenge.expiresAt <= Date.now()) {
    sledChallenge = null;
    sledRecordsError = errorCopy.sled_challenge_expired;
    renderPanel();
    return;
  }
  if (!connected) { tell('해변에 다시 연결한 뒤 도전해 주세요.'); return; }
  const token = sledChallenge.token;
  closePanel(false); clearSledChallengeUrl();
  go('sled', { sledChallengeToken: token });
}
function openPhotoBooth() {
  if (!ready || !world || !connected || panel || exitOpen() || skippingOpen() || sledLocked() || document.hidden || destroyed) return;
  dismissFirstStep(); endEveningView(); stopWalking(); closeChatMenu(); closeCameraMenu(); emoteMenu.close();
  photoBooth ??= createPhotoBooth({
    mount: root, world,
    getInviteUrl: () => inviteUrl(liveMeetInvite()),
    getInviteLabel: () => liveMeetInvite() ? '자리 초대 링크' : '같은 해변 초대 링크',
    onOpen: () => {
      root.dataset.photo = 'true'; chrome.inert = true; $('#sea-world').inert = true;
      world.setControlsLocked(true, { preserveEmote: true });
      createMeetInvite({ reuse: true, forPhoto: true });
    },
    onClose: () => {
      delete root.dataset.photo;
      chrome.inert = Boolean(panel) || exitOpen(); $('#sea-world').inert = Boolean(panel) || exitOpen();
      world?.setControlsLocked(worldControlsLocked()); resumeIncomingExperienceSoon();
    },
  });
  if (!photoBooth.open()) tell('지금 동작을 마친 뒤 사진을 찍을 수 있어요.');
}
function visitingAnotherBeach() { return Boolean(homeRoomId && homeRoomId !== roomId); }
function returnToHomeBeach() {
  if (!visitingAnotherBeach() || saving) return;
  try { sessionStorage.setItem('osey.sea.return-room', homeRoomId); } catch {}
  location.assign('/sea?room=' + encodeURIComponent(homeRoomId));
}
function saveProfilePreference() {
  chosenProfileId = me.id;
  try { localStorage.setItem(profileKey, JSON.stringify({ id: me.id, nickname: me.nickname, gender: me.gender, color: me.color, badge: badgeById(me.badge)?.id || badgeForGuest(me.id).id })); } catch {}
}
function hasChosenProfile() {
  if (me && chosenProfileId === me.id) return true;
  try { return JSON.parse(localStorage.getItem(profileKey) || 'null')?.id === me.id; } catch { return false; }
}
function initialSessionBody() {
  const body = requestedRoom ? { roomId: requestedRoom } : {};
  try {
    const saved = JSON.parse(localStorage.getItem(profileKey) || 'null');
    if (saved && /^[a-f0-9]{64}$/.test(saved.id) && typeof saved.nickname === 'string' && saved.nickname.trim() && [...saved.nickname].length <= 16 && !/[\p{Cc}\p{Cf}]/u.test(saved.nickname) && ['male', 'female'].includes(saved.gender) && palette[saved.color]) {
      Object.assign(body, { profileIfNew: true, nickname: saved.nickname, gender: saved.gender, color: saved.color });
      if (badgeById(saved.badge)) body.badge = saved.badge;
    }
  } catch { /* Public preferences are optional; the server still owns guest identity. */ }
  return body;
}
function announce(message) { $('#sea-aria').textContent = message; }
function tell(message) {
  if(panel){const feedback=$('#sea-sheet-feedback');feedback.textContent=message;feedback.hidden=false;return;}
  const notice = $('#sea-notice'), parkFeedback = $('#sea-park-feedback');
  const park = parkFeedback && compactHud.matches && zone === 'mine' && !stargazing;
  clearTimeout(toastTimer);
  notice.hidden = true;
  if (parkFeedback) parkFeedback.hidden = true;
  if (exitOpen() || skippingOpen() || (compactHud.matches && !park && (!$('#sea-first-step').hidden || ['starting', 'active', 'finishing'].includes(root.dataset.mining)))) {
    announce(message);
    return;
  }
  const node = park ? parkFeedback : notice;
  const arrival=compactHud.matches && message===HARBOR_JOURNEY_COPY.invitationArrival;
  node.dataset.arrival=String(arrival);
  node.textContent = arrival ? '초대받은 해변에 도착했어요.' : message;
  node.hidden = false;
  toastTimer = setTimeout(() => { node.hidden = true; }, 4500);
}
const mining = createMiningController({
  allowRepeat:true,
  request: body => api(roomPath('/mining'), { method: 'POST', body:body.action==='start'?{...body,collectCoin:true}:body, keepalive: body.action === 'cancel' }),
  beginMining: active => world?.beginMining(active) === true,
  endMining: () => world?.cancelMining(),
  onChange: renderMining,
  onError: error => tell(error.message),
  onReward: ({ actionId }) => {
    world?.celebrateMiningReward(actionId);
    refreshSkippingInventory();
  },
});
function refreshSkippingEntry(){
  const state=skippingGame?.getState()?.skipping,coins=Number.isFinite(state?.coins)?state.coins:0;
  const entry=$('#sea-skipping-entry');if(!entry)return;
  $('#sea-skipping-coins').textContent=String(coins);entry.disabled=!ready||!connected;
  entry.setAttribute('aria-label','물수제비 시작, 체험 코인 '+coins+'개');
  const reward = $('#sea-mobile-mining-reward');
  if (!reward) return;
  reward.disabled = entry.disabled;
  $('#sea-mobile-mining-coins').textContent = '체험 코인 ' + coins + '개';
  reward.hidden = ['starting', 'active', 'finishing'].includes(root.dataset.mining) || (!mining.getState().available && coins === 0);
  refreshMiningRewardChoices(coins);
}
function refreshMiningRewardChoices(coins) {
  if (panel !== 'mining-rewards') return;
  const skip = sheetBody.querySelector('[data-action="mining-skip"]');
  const boat = sheetBody.querySelector('[data-action="mining-dock"]');
  if (!skip || !boat) return;
  skip.disabled = !connected || coins === 0;
  skip.lastChild.textContent = coins ? '체험 코인 ' + coins + '개 보유 · 1개 사용' : '체험 코인이 필요해요';
  boat.disabled = !connected || !mining.getState().available;
  boat.lastChild.textContent = mining.getState().available ? '달빛선착장에서 글과 함께 띄우기' : '채굴하면 빛을 담을 수 있어요';
}
async function refreshSkippingInventory(){
  if(!roomId||!me||destroyed)return;
  const requestedRoomId=roomId,actor=me.id,revision=skippingGame?.getRevision?.();
  try{const value=await api(roomPath('/skipping'));if(roomId===requestedRoomId&&me?.id===actor&&!destroyed)skippingGame?.sync(value.skipping,revision);}catch{}
}
function applySkippingReplay(result, playLaunch = true){
  if(!result)return false;
  const played=world?.applySkippingThrow({...result,type:'skipping-throw'});
  if(playLaunch&&played&&result.playerId===me?.id)harborAudio.play('launch');return played;
}
function openSkipping({ challengeToken, mode = 'practice' } = {}){
  if (sledLocked()) return false;
  if(exitOpen())return false;
  if(!ready||!connected||document.hidden||destroyed||travelRequest){tell('해변에 연결된 뒤 물수제비를 시작해 주세요.');return false;}
  if(panel)closePanel(false);
  endEveningView();
  return skippingGame?.enter({mode,...(challengeToken?{challengeToken}:{})});
}
function initializeSkippingGame(){
  if(skippingGame)return;
  const mount=el('section','sea-skipping');root.append(mount);
  skippingGame=createSkippingGame({mount,getSelfId:()=>me?.id||null,
    getChallengeUrl:token=>{
      const url=new URL('/sea',location.origin);
      url.searchParams.set('room',roomId);url.searchParams.set('skip',token);
      return url.href;
    },
    request:body=>api(roomPath('/skipping'),body?{method:'POST',body}:{}),
    onEnter:()=>{if(!ready||!connected||destroyed||document.hidden)return false;suppressDockGuidance();mining.cancel();stopWalking();closeCameraMenu();closeChatMenu();emoteMenu?.close();if(stargazing)world.setStargazing(false);chrome.inert=true;return world.setSkippingMode(true);},
    onReady:attempt=>{const accepted=world.setSkippingMode(true,attempt);if(accepted&&me)players.set(me.id,{...me,x:attempt.spot.x,z:attempt.spot.z,rotation:attempt.spot.rotation,moving:false});return accepted;},onAim:aim=>world?.setSkippingAim(aim),onReplay:applySkippingReplay,onResultShown:result=>harborAudio.play('skip-result',result),
    onExit:()=>{world?.setSkippingMode(false);world?.setControlsLocked(worldControlsLocked());chrome.inert=Boolean(panel);$('#sea-world').inert=Boolean(panel);$('#sea-world').focus({preventScroll:true});resumeIncomingExperienceSoon();},
    onInvite:()=>{skippingGame.exit();openPanel('invite');},onMine:()=>{skippingGame.exit();go('mining');},
    onChange:state=>{root.dataset.skippingOpen=String(state.open);refreshSkippingEntry();},
  });
  skippingGame.setConnected(connected);refreshSkippingEntry();
}
function renderMining(state) {
  renderParkFlow($('#sea-park-flow'),state);
  const card = $('#sea-mining-card');
  const working = ['starting', 'active', 'finishing'].includes(state.status);
  const statusChanged = root.dataset.mining !== state.status;
  for (const exhibit of root.querySelectorAll('[data-exhibit]')) exhibit.disabled = working;
  const rewardChanged = root.dataset.miningGlow !== String(state.available);
  card.hidden = !working && !state.available;
  root.dataset.mining = state.status;
  root.dataset.miningGlow = String(state.available);
  refreshSledInboxBadge();
  refreshMobileAction();
  const phase = state.status === 'starting' ? '채굴을 준비하는 중' : !working&&state.available ? '채굴의 빛을 담을 수 있어요' : state.phase === 'found' ? '블록 후보 발견' : state.phase === 'validate' || state.status === 'finishing' ? '노드들이 확인하는 중' : '곡괭이로 캐는 중';
  if ($('#sea-mining-title').textContent !== phase) $('#sea-mining-title').textContent = phase;
  $('#sea-mining-progress').hidden = !working;
  $('#sea-mining-progress').value = state.progress;
  $('#sea-mining-reward-note').hidden = !state.available||working;
  $('[data-action="mining-cancel"]').hidden = !working;
  $('[data-action="mining-dock"]').hidden = !state.available||working;
  $('[data-action="skipping"][data-mining-reward]').hidden = !state.available||working;
  $('[data-action="mining-again"]').hidden = !state.available||working;
  const option = $('#sea-mining-glow-option');
  if (option) {
    option.hidden = !state.available;
    const input = $('#sea-mining-glow'); input.disabled = !state.available;
    if (!state.available) { input.checked = false; composeDraft.useMiningGlow = false; }
  }
  if (rewardChanged) changeInteraction();
  if (rewardChanged || statusChanged) { refreshSkippingEntry(); scheduleParkViewport(); }
}
function requestMining() {
  if (!ready || panel || exitOpen() || skippingOpen() || root.dataset.photo==='true' || stargazing || document.hidden || destroyed) return false;
  if (!connected) { tell('해변과 다시 연결된 뒤 채굴 바위를 눌러 주세요.'); return false; }
  suppressDockGuidance(); closeChatMenu(); closeCameraMenu(); emoteMenu?.close(); stopWalking(); requestRunning(mobileRunning);
  if (world.requestMining() === false) return false;
  walkStarted(); changeInteraction(); announce($('#sea-context-caption').textContent);
  return true;
}
async function startMining(request) {
  if (!ready || panel || exitOpen() || stargazing || document.hidden || destroyed || !connected) { world?.cancelMining(); return false; }
  sendPose(world?.getPose(), true);
  return mining.start(request);
}
function closeChatMenu(restoreFocus = false) {
  if (chatPopover.hidden) return false;
  chatPopover.hidden = true; chatButton.setAttribute('aria-expanded', 'false');
  if (restoreFocus) chatButton.focus({ preventScroll: true });
  return true;
}
function refreshQuickChatState() {
  const available = ready && connected && socket?.readyState === WebSocket.OPEN && !destroyed && !document.hidden;
  const cooling = Date.now() - lastQuickChatAt < 1000;
  chatButton.disabled = !available;
  for (const node of root.querySelectorAll('[data-quick-phrase]')) node.disabled = !available || cooling;
  for (const node of root.querySelectorAll('[data-action="greet-player"]')) node.disabled = !available;
  $('#sea-chat-status').textContent = !available ? '해변에 연결되면 인사를 건넬 수 있어요.' : cooling ? '잠시 뒤에 다시 인사할 수 있어요.' : '고른 한마디가 같은 해변의 친구들에게 보여요.';
  if (!available) closeChatMenu();
}
function openChatMenu() {
  if (!ready || !connected || panel || stargazing || document.hidden || destroyed) return false;
  suppressDockGuidance(); closeCameraMenu(); emoteMenu?.close(); stopWalking(); refreshQuickChatState();
  if (chatButton.disabled) return false;
  chatPopover.hidden = false; chatButton.setAttribute('aria-expanded', 'true');
  (chatPopover.querySelector('button[data-quick-phrase]:not(:disabled)') || chatPopover).focus({ preventScroll: true });
  return true;
}
function sendQuickPhrase(id) {
  const phrase = phraseById(id);
  if (!phrase || !ready || !connected || socket?.readyState !== WebSocket.OPEN || panel || stargazing || document.hidden || destroyed) return false;
  if (Date.now() - lastQuickChatAt < 1000) { $('#sea-chat-aria').textContent = '잠시 뒤에 다시 인사할 수 있어요.'; return false; }
  try { socket.send(JSON.stringify({ type: 'quick-chat', phraseId: phrase.id })); }
  catch { tell('해변과 다시 연결된 뒤 인사해 주세요.'); refreshQuickChatState(); return false; }
  lastQuickChatAt = Date.now(); refreshQuickChatState(); clearTimeout(quickChatTimer);
  quickChatTimer = setTimeout(refreshQuickChatState, 1000);
  closeChatMenu(); $('#sea-world').focus({ preventScroll: true });
  $('#sea-chat-aria').textContent = '‘' + phrase.label + '’ 인사를 건넸어요.';
  return true;
}
function el(tag, className, text) {
  const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node;
}
function refreshControlHint(mode = finePointer.matches ? 'keyboard' : 'pointer') {
  root.dataset.inputMode = mode;
  const hint = $('#sea-walk-hint');
  const display = finePointer.matches || mode === 'keyboard' ? 'keyboard' : 'touch';
  hint.hidden = false;
  if (hint.dataset.controls === display) return;
  hint.dataset.controls = display;
  if (display === 'keyboard') {
    const group = (keys, description) => { const item = el('span', 'sea-key-hint'); keys.forEach((key, index) => { if (index) item.append(' / '); item.append(el('kbd', '', key)); }); item.append(' ' + description + ' '); return item; };
    hint.replaceChildren(group(['WASD', '↑ ↓ ← →'], '이동'), group(['Shift'], '달리기'), group(['Space'], '점프'), group(['E'], '확인 / 앉기'), group(['G'], '표현'), group(['1–6'], '선택'), el('span', 'sea-key-hint', '드래그 시점'));
  }
  else hint.textContent = '조이스틱을 밀어 이동해요';
}
function requestRunning(value) { world?.setRunning(Boolean(value) && ready && !panel && !exitOpen() && !document.hidden && !destroyed); }
function refreshRunChoice() {
  root.dataset.runMode = mobileRunning ? 'run' : 'walk';
  runButton.setAttribute('aria-pressed', String(mobileRunning));
  runButton.setAttribute('aria-label', mobileRunning ? '달리기 모드. 걷기로 바꾸기' : '걷기 모드. 달리기로 바꾸기');
  $('#sea-run-label').textContent = mobileRunning ? '달리기' : '걷기';
}
function walkStarted() {
  dismissReturnSummary();
  if (!finePointer.matches && root.dataset.inputMode !== 'keyboard') $('#sea-walk-hint').hidden = true;
}
function button(action, text, className = 'sea-primary') {
  const node = el('button', className, text); node.type = 'button'; node.dataset.action = action; return node;
}
function colorDot(color) { const node = el('span', 'sea-swatch'); node.style.setProperty('--boat-color', palette[color]?.hex || palette.cream.hex); return node; }
function changeAtmosphere(mode) {
  if (!Object.hasOwn(atmospheres, mode)) return;
  atmosphere = mode; root.dataset.atmosphere = mode;
  harborAudio.setAtmosphere(mode);
  root.querySelectorAll('[data-atmosphere]').forEach(node => node.setAttribute('aria-pressed', String(node.dataset.atmosphere === mode)));
  try { if(!stargazing&&!eveningView)localStorage.setItem(atmosphereKey, mode); } catch { /* Scenery also works when browser storage is unavailable. */ }
}
function displayNumber(number) { return '#' + String(number).padStart(2, '0'); }
function isMine(boat) { return Boolean(me && boat.ownerId === me.id); }
function ownBoats() { return [...publicBoats.values()].filter(isMine).sort((a, b) => b.createdAt - a.createdAt || b.number - a.number); }
function statusText(boat) { return Date.now() - boat.createdAt < 5000 ? '달빛바다로 떠나는 중' : '달빛바다에 떠 있는 중'; }
function updateCounts() {
  $('#sea-boat-count').textContent = String(ownBoats().length);
  root.dataset.boatCount = String(ownBoats().length);
}
async function refreshReplyNotice() {
  if (!roomId || !me || destroyed) return;
  const revision = ++replyNoticeRevision, actor = me.id, beach = roomId;
  try {
    const { threads } = await api(roomPath('/boats'), { method: 'POST', body: { action: 'reply-list' } });
    if (destroyed || revision !== replyNoticeRevision || actor !== me?.id || beach !== roomId) return;
    if (!Array.isArray(threads) || threads.some(thread => !thread || !['owner', 'recipient'].includes(thread.role)
      || !['waiting', 'opened', 'answered'].includes(thread.status)
      || (thread.role === 'owner' && thread.status === 'answered' ? typeof thread.unread !== 'boolean' : Object.hasOwn(thread, 'unread')))) throw new Error('Invalid reply summary');
    const count = threads.filter(thread => thread.role === 'owner' && thread.status === 'answered' && thread.unread === true).length;
    replyNoticeStatus = 'ready';
    unreadReplyCount = count;
    const badge = $('#sea-unread-replies');
    badge.hidden = unreadReplyCount === 0;
    badge.textContent = String(unreadReplyCount);
    $('[data-action="fleet"]').setAttribute('aria-label', unreadReplyCount ? '내 종이배 보기, 읽지 않은 답장 ' + unreadReplyCount + '개' : '내 종이배 보기');
    const inbox = sheetBody.querySelector('[data-action="boat-replies"]');
    if (inbox) inbox.textContent = replyInboxLabel();
    returnSummary?.update({ replies: { status: 'ready', count: unreadReplyCount } });
    refreshReturnSummary();
  } catch {
    if (destroyed || revision !== replyNoticeRevision || actor !== me?.id || beach !== roomId) return;
    if (replyNoticeStatus !== 'ready') replyNoticeStatus = 'unavailable';
    returnSummary?.update({ replies: replyNoticeStatus === 'ready' ? { status: 'ready', count: unreadReplyCount } : { status: 'unavailable' } });
    refreshReturnSummary();
  }
}
function replyInboxLabel() {
  return '답장 종이배 보기' + (unreadReplyCount ? ' · 새 답장 ' + unreadReplyCount + '개' : '');
}
function upsertBoat(boat, animate = false) {
  if (!boat || typeof boat.id !== 'string' || !palette[boat.color]) return;
  const existed = publicBoats.has(boat.id);
  const effect = publicBoatEffect(boat);
  publicBoats.set(boat.id, { id: boat.id, ownerId: boat.ownerId, number: boat.number, color: boat.color, createdAt: boat.createdAt, ...(effect ? { effect } : {}) });
  if (!existed && world) world.addBoat({ id: boat.id, ownerId: boat.ownerId, number: boat.number, color: palette[boat.color].hex, mine: isMine(boat), createdAt: boat.createdAt, animate, ...(effect ? { effect } : {}) });
  updateCounts();
}
function reconcileBoats(boats) {
  const ids = new Set(boats.map(boat => boat.id));
  for (const id of publicBoats.keys()) if (!ids.has(id)) { world?.removeBoat(id); publicBoats.delete(id); ownRecords.delete(id); }
  for (const boat of boats) upsertBoat(boat, false);
  if (pruneWardrobeAppearances()) world?.setWardrobe?.(Object.fromEntries(wardrobeAppearances));
  updateCounts(); if (panel === 'fleet') renderPanel();
}
function removeBoat(id) {
  world?.removeBoat(id); publicBoats.delete(id); const record = ownRecords.get(id); if (record) record.text = ''; ownRecords.delete(id); updateCounts();
  if (pruneWardrobeAppearances()) world?.setWardrobe?.(Object.fromEntries(wardrobeAppearances));
  boatRepliesUi.refresh(id);
  void refreshReplyNotice();
  if (panel === 'fleet') renderPanel(); else if (panel === 'boat' && selectedId === id) openPanel('fleet');
}
function syncPlayers() {
  const own = players.get(me?.id);
  if (own && me) {
    const badge = (badgeById(own.badge) || badgeForGuest(me.id)).id;
    if (own.nickname !== me.nickname || own.gender !== me.gender || own.color !== me.color || badge !== me.badge) {
      const chosen = hasChosenProfile();
      me = { ...me, nickname: own.nickname, gender: own.gender, color: own.color, badge };
      $('#sea-self-name').textContent = me.nickname;
      if (panel !== 'profile') world?.setLocalAvatar({ ...me, color: palette[me.color]?.hex || palette.blue.hex });
      if (chosen) saveProfilePreference();
    }
  }
  const others = [...players.values()].filter(player => player.id !== me?.id);
  world?.syncPlayers(others.map(player => { const shown = socialVisibility.present(player); return { ...shown, color: palette[player.color]?.hex || palette.blue.hex, nickname: socialVisibility.isHidden(player.id) ? shown.nickname : shown.nickname + ' · ' + player.id.slice(-4).toUpperCase() }; }));
  if (pruneWardrobeAppearances()) world?.setWardrobe?.(Object.fromEntries(wardrobeAppearances));
  $('#sea-room-count').textContent = connected ? String(players.size) : '—';
  root.dataset.playerCount = String(connected ? players.size : 0);
  friendObjective.reconcile({ selfId: me?.id, knownPlayerIds: [...players.keys()].filter(id => !socialVisibility.isHidden(id)) });
  refreshFriendObjective();
}
function connectionState(state) {
  connected = state === 'connected';
  const interruptedMeet = !connected && Boolean(meetRequest);
  skippingGame?.setConnected(connected);refreshSkippingEntry();
  root.dataset.connection = state;
  const [status, shortStatus] = {
    connected: ['같은 해변에 연결됨', ''],
    connecting: ['해변에 연결하는 중', '연결 중'],
    disconnected: ['연결을 다시 기다리는 중', '연결 끊김'],
    restricted: ['이 해변 이용이 잠시 제한됐어요', '이용 제한'],
    locked: ['해변 입장이 잠시 제한됐어요', '입장 제한'],
    full: ['해변 자리가 가득 찼어요', '자리 없음'],
  }[state];
  $('#sea-room-status').textContent = status;
  $('#sea-room-short-status').textContent = shortStatus;
  $('#sea-room-short-status').hidden = connected;
  $('.sea-room-people').hidden = !connected;
  refreshConnectionDetail();
  if (panel === 'sled-inbox') renderPanel();
  if (!connected) {
    clearSledExperience();
    suppressDockGuidance(); mining.cancel(); players.clear(); syncPlayers();
    stopVerifyingBlock();
    if (interruptedMeet) finishMeetRequest('해변에 다시 연결한 뒤 링크를 만들 수 있어요.');
  }
  refreshVerification();
  if (panel === 'invite' && !interruptedMeet) refreshMeetInvite();
  if (panel === 'evening') renderPanel();
  refreshQuickChatState();
}
function sendPose(pose, force = false) {
  if(travelRequest || ownSled())return false;
  return poseSender.send(pose,force);
}
function finishTravelRequest() {
  clearTimeout(travelTimer);
  travelRequest = null;
  delete root.dataset.travelling;
  world?.setControlsLocked(worldControlsLocked());
  changeInteraction();
  resumeIncomingExperienceSoon();
}
function startTravel(destination, packet, { useMiningGlow = false, openSledChoices = false, rematchStartedAt, joinSled = false, sledChallengeToken, openPhoto = false } = {}) {
  const fadeStart = reducedMotion.matches ? null : performance.now();
  travelRequest = { zone: destination, epoch: socketEpoch, useMiningGlow, openSledChoices, rematchStartedAt, joinSled, sledChallengeToken, openPhoto, fadeStart };
  if (fadeStart !== null) root.dataset.travelling = 'true';
  poseSender.reset();
  world.setControlsLocked(true);
  socket.send(JSON.stringify(packet));
  travelTimer = setTimeout(() => { if (travelRequest) { suppressDockGuidance(); connect(); } }, 4000);
  walkStarted();
  refreshDockGuidance();
  announce('바로 이동하고 있어요.');
}
function clearPendingMeet() {
  pendingMeet = null;
  const current = new URL(location.href);
  if (current.searchParams.has('meet')) {
    current.searchParams.delete('meet');
    history.replaceState(history.state, '', current);
  }
}
function arriveAtDestination(value) {
  const requested = travelRequest;
  const arrive = () => {
    if (destroyed || requested !== travelRequest) return;
    const preserveSkipping = value.zone === 'skipping' && skippingOpen();
    stopWalking();
    world?.setPose(value.player, { preserveSkipping });
    if (!preserveSkipping) world?.resetView();
    syncPlayers();
    finishTravelRequest();
    sendPose(world?.getPose(), true);
    const names = { dock: '달빛선착장', bench: '벤치', shore: '달빛바다', mining: '달빛파크', skipping: '물수제비 구역', sled: '모래언덕 썰매장' };
    if (value.zone === 'meet') {
      clearPendingMeet();
      tell('친구가 초대한 자리에 도착했어요.');
    } else announce((names[value.zone] || '목적지') + '에 도착했어요.');
    if (value.zone === 'dock' && requested?.zone === 'dock') {
      dockGuidance.arrive(world.getPosition(), { useMiningGlow: requested.useMiningGlow, action: avatarAction, canOpen: connected && !panel && !stargazing && !document.hidden });
    } else if (value.zone === 'bench' && value.benchId) world?.sitOnBench(value.benchId);
    else if (value.zone === 'sled' && requested?.zone === 'sled' && !panel && !document.hidden) {
      if (isSledChallengeToken(requested.sledChallengeToken)) requestSled('challenge', requested.sledChallengeToken);
      else if (Number.isFinite(requested.rematchStartedAt)) requestSled('rematch', requested.rematchStartedAt);
      else if (requested.joinSled && canJoinSledLobby()) requestSled('ready');
      else if (requested.openSledChoices) openPanel('sled');
    }
    if (value.zone === 'shore' && requested?.openPhoto && !panel && !document.hidden) openPhotoBooth();
    refreshDockGuidance();
  };
  clearTimeout(travelTimer);
  const fadeTime = requested?.fadeStart != null && requested.zone === value.zone && !reducedMotion.matches && !document.hidden
    ? Math.max(0, 155 - (performance.now() - requested.fadeStart)) : 0;
  if (fadeTime > 0) travelTimer = setTimeout(arrive, fadeTime);
  else arrive();
}
async function connect() {
  if (destroyed || document.hidden || !roomId || !me) return;
  finishTravelRequest();clearTimeout(reconnectTimer); clearInterval(heartbeat);
  const epoch = ++socketEpoch; if (socket) { try { socket.close(1000, 'reconnect'); } catch {} }
  poseSender.reset();
  connectionState('connecting');
  try {
    const value = await api(roomPath('/moderation-state'));
    if (epoch !== socketEpoch || destroyed || document.hidden) return;
    if (typeof value.canJoin === 'boolean') moderationState = value;
    if (!moderationState.canJoin) {
      connectionState(moderationState.restrictedUntil ? 'restricted' : 'locked');
      const until = moderationState.restrictedUntil || moderationState.lockedUntil;
      if (lastModerationNotice !== until) { lastModerationNotice = until; tell('이 해변의 이용 또는 입장이 잠시 제한됐어요. 메뉴에서 연결 상태를 확인해 주세요.'); }
      reconnectTimer = setTimeout(connect, Math.max(1000, Math.min(30000, (Number(until) || Date.now()+30000)-Date.now()+100)));
      return;
    }
  } catch { if (epoch !== socketEpoch || destroyed || document.hidden) return; }
  lastModerationNotice = null;
  const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
  socket = new WebSocket(scheme + '//' + location.host + roomPath('/socket'));
  socket.addEventListener('open', () => {
    if (epoch !== socketEpoch) return;
    socket.send(JSON.stringify({ type: 'sled-course', revision: SLED_COURSE_REVISION }));
    reconnectAttempt = 0; moderationState = { canJoin: true, restrictedUntil: null, lockedUntil: null }; connectionWatchdog.reset(); connectionState('connected');
    // Also resend a resting pose so a restored connection can catch up after
    // its first movement-bound check, even when the person is standing still.
    const check = () => {
      if (epoch !== socketEpoch || destroyed || document.hidden) return;
      const health = connectionWatchdog.tick(socket);
      if (health !== 'alive') { poseSender.reset(); connectionState('disconnected'); try { socket.close(4000, 'connection timeout'); } catch {} clearInterval(heartbeat); reconnectTimer = setTimeout(connect, 700); return; }
      sendPose(world?.getPose(), true);
    };
    check(); heartbeat = setInterval(check, 1000);
  });
  socket.addEventListener('message', event => {
    if (epoch !== socketEpoch) return;
    let value; try { value = JSON.parse(event.data); } catch { return; }
    if (!value || typeof value !== 'object' || Array.isArray(value)) return;
    connectionWatchdog.heard();
    if (value.type === 'pong') return;
    if (value.type === 'snapshot') {
      world?.applyCreatureMotion(value.creatures,true);
      players.clear(); for (const player of value.players || []) if (player?.id) players.set(player.id, player);
      // Rejoin at the room's accepted position rather than keeping an offline
      // position that the server might reject as an impossible jump.
      const ownPose = players.get(me.id); if (ownPose) { dockGuidance.restore(ownPose); world?.setPose(ownPose,{preserveSkipping:true}); refreshDockGuidance(); }
      reconcileBoats(value.boats || []); syncPlayers();
      applyWardrobeSnapshot(value.wardrobe);
      if (value.sledRace) receiveSledRace(value.sledRace, value.serverNow);
      else {
        clearSledExperience();
        receiveSledLobby(value.sledLobby, value.serverNow);
        if (value.sledResult?.startedAt === sledLastStartedAt) finishSledRace(value.sledResult);
      }
      mining.sync(value.mining);
      for(const effect of value.effects||[])world?.applyBeachAction(effect);
      skippingGame?.sync(value.skipping);for(const effect of value.skippingEffects||[])applySkippingReplay(effect,false);
      snapshotEpoch = epoch;
      boatRepliesUi.refresh();
      void refreshReplyNotice();
      void sledInbox?.load();
      openIncomingExperience();
      // Start from this scene's current pose; the server applies its movement bound.
      setTimeout(() => { if (epoch === socketEpoch) sendPose(world?.getPose(), true); }, 100);
    } else if (value.type === 'pose-correction' && value.player?.id === me.id) {
      if (ownSled()) return;
      const corrected=resolveSeaPoseCorrection(world?.getPose(),value);
      if(!corrected)return;
      players.set(me.id, corrected);
      // A blocked-input correction continues the deliberate route; snapshots still reset it.
      if (value.reason !== 'player-blocked' || !dockGuidance.isWalkingToDock()) dockGuidance.restore(corrected);
      world?.setPose(corrected,{preserveInput:value.reason==='player-blocked'}); refreshDockGuidance(); syncPlayers();
      if (value.reason === 'seat-taken') tell('다른 친구가 먼저 앉았어요. 옆자리를 골라 주세요.');
    } else if (value.type === 'players') {
      players.clear(); for (const player of value.players || []) if (player?.id) players.set(player.id, player); syncPlayers();
    } else if (value.type === 'travel' && value.player?.id) {
      players.set(value.player.id,value.player);
      if (value.player.id === me.id) arriveAtDestination(value);
      else { syncPlayers(); world?.snapPlayer?.(value.player); }
    } else if (value.type === 'sled-lobby') {
      receiveSledLobby(value, value.serverNow);
    } else if (value.type === 'sled-race') {
      receiveSledRace(value.race, value.serverNow, value.steerAck);
    } else if (value.type === 'sled-result') {
      finishSledRace(value);
    } else if (value.type === 'sled-inbox') {
      sledInbox?.sync(value.inbox, { announce: true });
    } else if (value.type === 'sled-record') {
      applySledBest(value.best);
      if (panel === 'sled-records') renderPanel();
    } else if (value.type === 'wardrobe') {
      if (typeof value.guestId === 'string') {
        wardrobeAppearances.set(value.guestId, readWardrobeAppearance(value.equipped));
        pruneWardrobeAppearances();
        world?.setWardrobe?.(Object.fromEntries(wardrobeAppearances));
      }
    } else if (value.type === 'wardrobe-state') {
      applyOwnWardrobe(value.wardrobe, { fromSocket: true });
    } else if (value.type === 'sled-blocked') {
      if (sledRequest) {
        const requestedMode = sledRequest;
        clearSledRequest();
        const messages = {
          busy: '썰매를 타는 중인 여행자가 있어요. 잠시 뒤 다시 눌러 주세요.',
          approach: '출발 표지 가까이에서 멈춘 뒤 다시 눌러 주세요.',
          unavailable: '지금 동작을 마친 뒤 썰매를 탈 수 있어요.',
          'waiting-reconnect': '친구가 해변에 다시 연결하면 경주에 참가할 수 있어요.',
          reserved: '두 여행자가 재대결을 준비하고 있어요. 잠시 뒤 다시 눌러 주세요.',
          expired: requestedMode === 'challenge' ? errorCopy.sled_challenge_expired : '재대결 신청 시간이 끝났어요. 출발 지점에서 새 경주를 시작해 주세요.',
          missing: '도전 기록을 찾을 수 없어요. 새 도전 링크를 받아 주세요.',
          update: SLED_UPDATE_NOTICE,
        };
        tell(messages[value.reason] || '잠시 뒤 다시 눌러 주세요.');
      }
    } else if (value.type === 'evening-memory' && value.evening?.schedule) {
      eveningRevision++;
      applyEveningState(value.evening);
      if (panel !== 'evening') tell('친구와 함께 본 저녁을 기록했어요.');
    } else if (value.type === 'boat-reply-updated' && typeof value.boatId === 'string') {
      boatRepliesUi.refresh(value.boatId);
      void refreshReplyNotice();
      if (value.reason === 'replied' && !panel && !document.hidden) tell('종이배에 답장이 도착했어요.');
    } else if (value.type === 'block-verification') {
      receiveVerification(value);
    } else if (value.type === 'block-verify-error') {
      stopVerifyingBlock();
      refreshVerification();
      const messages = { distance: '노드 가까이에서 멈춘 뒤 다시 눌러 주세요.', duplicate: '이번 블록은 이미 확인했어요. 다른 여행자의 검증을 기다려 주세요.', occupied: '이미 결과가 켜진 노드예요. 다른 노드를 골라 주세요.' };
      reportVerification(messages[value.reason] || '잠시 뒤 다시 검증해 주세요.');
    } else if (value.type === 'meet-created' || value.type === 'meet-error') {
      receiveMeetReply(value);
    } else if(value.type==='travel-blocked') {
      const messages = { wait: '이동한 뒤 잠시만 기다려 주세요.', update: SLED_UPDATE_NOTICE };
      finishTravelRequest();suppressDockGuidance();tell(messages[value.reason] || '도착할 자리가 비어 있지 않아요. 잠시 후 다시 눌러 주세요.');
    } else if (value.type === 'pose' && value.player?.id) {
      players.set(value.player.id, value.player); syncPlayers();
    } else if(value.type==='beach-action-blocked'&&value.id==='dog'){
      tell(value.reason==='moving'?'잠깐 멈춘 뒤 강아지를 쓰다듬어 주세요.':value.reason==='busy'?'동작이 끝나면 강아지를 쓰다듬을 수 있어요.':value.reason==='too-close'?'강아지와 조금 떨어져 다시 눌러 주세요.':'강아지에게 조금 더 다가가 다시 눌러 주세요.');
    } else if(value.type==='creature-motion'){
      world?.applyCreatureMotion(value.creatures);
    } else if(value.type==='beach-life'){
      if(world?.applyBeachAction(value)&&beachFeedback[value.id])announce(value.id==='sandcastle'?['','모래성 꼭대기가 조금 무너졌어요.','성벽이 무너지고 있어요.','모래성이 작은 모래더미가 됐어요. 잠시 후 다시 쌓여요.'][value.stage]||beachFeedback[value.id]:beachFeedback[value.id]);
    } else if (value.type === 'quick-chat') {
      const phrase = phraseById(value.phraseId), speaker = value.playerId === me?.id ? me : players.get(value.playerId);
      if (phrase && speaker && Number.isFinite(value.at) && !socialVisibility.isHidden(value.playerId)) {
        if (world?.showQuickChat?.(value)) $('#sea-chat-aria').textContent = speaker.nickname + ': ' + phrase.label;
        if (friendObjective.observe(value, { selfId: me.id, knownPlayerIds: [...players.keys()].filter(id => !socialVisibility.isHidden(id)) })) tell('서로 인사를 나눴어요. 함께 해변을 둘러볼까요?');
        refreshFriendObjective();
      }
    } else if(value.type==='skipping-state'){skippingGame?.sync(value.skipping);}
    else if(value.type==='skipping-throw'){applySkippingReplay(value);skippingGame?.applyEvent(value);if(skippingOpen()&&value.playerId!==me?.id){clearTimeout(skippingRefreshTimer);skippingRefreshTimer=setTimeout(refreshSkippingInventory,250);}}
    else if (value.type === 'mining-reward') { mining.sync({...value.mining,completedActionId:value.completedActionId}); }
    else if (value.type === 'boat-upsert') { upsertBoat(value.boat, value.animate === true); if (panel === 'fleet') renderPanel(); }
    else if (value.type === 'boat-remove') removeBoat(value.id);
  });
  socket.addEventListener('close', () => {
    if (epoch !== socketEpoch || destroyed) return;
    finishTravelRequest();clearInterval(heartbeat); connectionState('disconnected');
    if (!document.hidden) reconnectTimer = setTimeout(connect, Math.min(8000, 700 * 2 ** reconnectAttempt++) + Math.random() * 250);
  });
  socket.addEventListener('error', () => { if (epoch === socketEpoch) { connectionState('disconnected');checkRoomCapacity(epoch); } });
}
function changeZone(data) {
  zone = data.zone; nearDock = Boolean(data.nearDock); root.dataset.zone = zone;
  $('#sea-mine-overview').hidden = zone !== 'mine' && root.dataset.miningOverview !== 'true';
  $('#sea-zone').textContent = nearDock ? '달빛선착장 · 종이배 띄우기' : zone === 'mine' ? '달빛파크' : zone === 'sled' ? '모래언덕 썰매장' : zone === 'bench' ? '달빛해변 · 벤치' : '달빛해변';
  changeInteraction();
  root.querySelectorAll('[data-go]').forEach(node => { if (node.dataset.go === (zone === 'mine' ? 'mining' : zone)) node.setAttribute('aria-current', 'location'); else node.removeAttribute('aria-current'); });
  dockGuidance.observe(data, { action: avatarAction });
}
function refreshDockGuidance() { $('#sea-dock-guidance').hidden = !dockGuidance.isWalkingToDock(); refreshMobileAction(); }
function suppressDockGuidance() { dockGuidance.suppress(); refreshDockGuidance(); }
function movementStopped(position) {
  changeZone(position);
  frameEveningIfReady();
  dockGuidance.observe(position, { stopped: true, action: avatarAction, canOpen: ready && connected && !panel && !stargazing && !document.hidden && !destroyed });
  refreshDockGuidance(); changeInteraction();
}
function getInteraction() { return world?.getInteraction() || { type: nearDock ? 'dock' : 'walk-dock' }; }
function changeInteraction(context = getInteraction()) {
  if (sledLobby?.waitingId && !waitingForSled()) updateSledHud();
  const rawPlayer = context.type === 'player' ? players.get(context.player?.id) : null;
  const player = rawPlayer ? socialVisibility.present(rawPlayer) : null;
  const miningWorking = context.type === 'mining' && ['starting', 'active', 'finishing'].includes(mining.getState().status);
  const miningReward = context.type === 'mining' && mining.getState().available;
  root.dataset.interaction = context.type;
  refreshMobileAction(context);
  const entering = context.type === 'stand' && context.phase === 'entering';
  const leaving = context.type === 'stand' && context.phase === 'leaving';
  const caption = dockGuidance.isWalkingToDock() ? '달빛선착장으로 이동하고 있어요.' : context.type === 'walk-mining' ? '달빛파크로 이동하고 있어요.' : leaving ? '일어나고 있어요.' : entering ? '벤치에 앉고 있어요.' : context.type === 'stand' ? '바다를 바라보며 쉬고 있어요.'
    : player ? player.nickname + '님이 가까이 있어요.'
    : context.type === 'sled' ? '모래언덕에서 바다를 향해 내려가요.'
    : context.type === 'evening' ? '전망대에서 오늘의 저녁 바다를 확인해 보세요.'
    : context.type === 'block-verify' ? '같은 블록을 친구와 다른 노드에서 확인해 보세요.'
    : context.type === 'mining-info' ? context.label + ' 안내판이에요.'
    : context.type==='skipping'?'바다 위로 코인을 튕겨 기록을 남겨 보세요.': context.type==='beach-life'?context.caption
    : miningWorking ? '이동하거나 점프하면 채굴을 멈춰요.' : miningReward ? '체험 코인을 더 캐거나 바다에서 물수제비를 즐겨 보세요.' : context.type === 'mining' ? '채굴 체험에서 비트코인의 원리를 알아보세요.'
    : context.type === 'bench' ? '벤치에 앉아 잠시 쉬어 가세요.'
    : context.type === 'dock' ? '내 마음을 배에 담아볼까요?' : '달빛선착장으로 바로 이동할까요?';
  $('#sea-context-caption').textContent = caption;
  contextButton.textContent = context.type === 'walk-mining' ? '달빛파크로 이동 중' : leaving ? '일어나는 중' : entering ? '앉기 취소' : context.type === 'stand' ? '일어나기' : player ? '여행자 확인' : context.type === 'evening' ? '저녁 바다 보기' : context.type === 'block-verify' ? (blockVerification?.results.some(result => result.nodeId === context.id || result.playerId === me?.id) ? '블록 검증 결과 보기' : blockVerificationNode(context.id).label + ' 노드 검증') : context.type === 'mining-info' ? ({ work: '채굴 원리 보기', nodes: '네트워크 보기', chain: '블록 구조 보기', blocks: '블록 전시 보기', history: '비트코인 역사 보기' }[context.id] || '전시 보기') :context.type==='skipping'?'물수제비 하기':context.type==='beach-life'?context.label: miningWorking ? '채굴 멈추기' : context.type === 'mining' ? '체험 코인 채굴하기' : context.type === 'bench' ? '벤치에 앉기' : context.type === 'dock' ? '종이배 띄우기' : '달빛선착장으로 가기';
  contextButton.dataset.beachId=context.type==='beach-life'?context.id:'';
  if (context.type === 'sled') contextButton.textContent = sledRequest ? '썰매 준비 중' : canJoinSledLobby() ? '경주 참가' : '썰매 타기';
  contextButton.disabled = !ready || saving || Boolean(travelRequest) || sledLocked() || (context.type === 'sled' && !connected) || leaving || context.type === 'walk-mining';
}
function refreshEmoteState() {
  const available = avatarAction === 'idle' || avatarAction === 'emote';
  emoteButton.disabled = !ready;
  const note = avatarAction === 'jump' ? '점프를 마친 뒤에 표현할 수 있어요.' : avatarAction === 'sit' ? '일어난 뒤에 표현할 수 있어요.' : avatarAction === 'mine' ? '채굴을 마치거나 멈춘 뒤에 표현할 수 있어요.' : '이동하거나 점프하면 표현을 멈춰요.';
  $('#sea-emote-status').textContent = note;
  for (const option of root.querySelectorAll('[data-emote]')) {
    option.disabled = !ready || !available;
    option.setAttribute('aria-pressed', String(option.dataset.emote === activeEmote?.id));
  }
  const current = $('#sea-emote-current');
  current.hidden = !activeEmote; current.textContent = activeEmote ? '표현 중 · ' + activeEmote.label : '';
  root.dataset.activeEmote = activeEmote?.id || '';
  return note;
}
function chooseEmote(id) {
  if (!ready || panel || exitOpen() || stargazing || document.hidden || destroyed || !emoteById(id)) return false;
  if (avatarAction !== 'idle' && avatarAction !== 'emote') { $('#sea-emote-aria').textContent = refreshEmoteState(); return true; }
  return emoteMenu.select(id);
}
function toggleEmoteMenu() {
  if (!ready || panel || exitOpen() || skippingOpen() || root.dataset.photo==='true' || stargazing || document.hidden || destroyed) return false;
  if (compactHud.matches) { openPanel('social'); return true; }
  dismissReturnSummary(); suppressDockGuidance(); closeCameraMenu();
  closeChatMenu();
  refreshEmoteState(); stopWalking(); return emoteMenu.toggle();
}
function cancelEmote() {
  const closed = emoteMenu?.close(true) || false;
  const cancelled = world?.cancelEmote() || false;
  return closed || cancelled;
}
function changeAction({ action = 'idle', emote, reason } = {}) {
  const previousEmote = activeEmote?.id;
  activeEmote = action === 'emote' ? emoteById(emote) : null;
  avatarAction = action; root.dataset.avatarAction = action;
  if (action !== 'idle') { dismissReturnSummary(); suppressDockGuidance(); }
  runButton.disabled = !ready;
  jumpButton.disabled = !ready || action === 'jump' || action === 'sit';
  jumpButton.setAttribute('aria-label', action === 'sit' ? '앉아 있는 동안에는 점프할 수 없습니다' : '점프 · Space');
  refreshEmoteState();
  if (activeEmote?.id !== previousEmote) $('#sea-emote-aria').textContent = activeEmote ? activeEmote.label + ' 표현을 하고 있어요.' : previousEmote ? '표현을 마쳤어요.' : '';
  changeInteraction();
  if (reason === 'seat-taken') tell('다른 친구가 먼저 앉았어요. 옆자리를 골라 주세요.');
}
function jump() {
  if (!ready || panel || exitOpen() || sledLocked() || stargazing || document.hidden || destroyed || !['idle', 'emote', 'mine'].includes(avatarAction)) return;
  suppressDockGuidance(); mining.cancel();
  if (world?.jump()) walkStarted();
}
function showPlayer(id) {
  if (!players.has(id) || id === me?.id) return;
  selectedPlayerSnapshot = { ...players.get(id) };
  openPanel('player', id);
}
function showMiningInfo(id) {
  if (['work', 'nodes', 'chain', 'blocks', 'history'].includes(id)) openPanel('mining-info', id);
}
function disposeMuseum() { if (museumView) saveMuseumBookmark(museumView.getBookmark()); museumView?.dispose(); museumView = null; }
function stopWalking() { moveHeld = false; if (controls) controls.reset(); else world?.setInput(0, 0); requestRunning(false); }
function rememberComposeDraft() {
  if (panel !== 'compose') return;
  const input = $('#sea-letter-input');
  if (input) composeDraft = { text: input.value, useMiningGlow: $('#sea-mining-glow')?.checked === true };
}
function openCompose({ useMiningGlow = false } = {}) {
  if (useMiningGlow && mining.getState().available) composeDraft.useMiningGlow = true;
  openPanel('compose');
}
function closePanel(focus = true, playSound = true) {
  const closingProfile = panel === 'profile';
  const closingInvite = panel === 'invite';
  if (panel && playSound) harborAudio.play('close');
  if (panel === 'profile' && me) world?.setLocalAvatar({ ...me, color: palette[me.color].hex });
  rememberComposeDraft();
  disposeMuseum(); recoveryBackup = null;
  if (panel === 'report') { guestReporter?.dispose(); guestReporter = null; reportTarget = null; }
  panelScope.advance(null);saving=false;
  sheetBody.replaceChildren(); sheetFooter.replaceChildren(); sheetFooter.hidden = true; $('#sea-sheet-feedback').hidden=true; cover.hidden = true; chrome.inert = exitOpen(); $('#sea-world').inert = exitOpen(); panel = null; delete root.dataset.panel; world?.setControlsLocked(worldControlsLocked()); world?.setPaused(document.hidden||exitOpen());
  if (focus) {
    if (lastFocus?.isConnected && lastFocus.getClientRects().length) lastFocus.focus({ preventScroll: true });
    else if (closingInvite) (waitingForSled() ? sledWaiting.querySelector('button') : $('#sea-world')).focus({ preventScroll: true });
  }
  if (closingProfile && needsFirstStep && !ownBoats().length) $('#sea-first-step').hidden = false;
  resumeIncomingExperienceSoon();
}
function dismissPanel() {
  if (panel === 'boat-reply-invite') clearIncomingReplyHash(selectedId);
  if (panel === 'sled-records' && selectedId) clearSledChallengeUrl();
  closePanel();
}
function dismissBoatDeleteConfirmation() {
  const confirmation = sheetBody.querySelector('.sea-confirm');
  if (!confirmation || confirmation.hidden) return false;
  confirmation.hidden = true;
  sheetBody.querySelector('[data-action="delete-question"]').focus({ preventScroll: true });
  return true;
}
function openPanel(name, id = null, opener = document.activeElement) {
  const waitingInvite = name === 'invite' && waitingForSled() && !ownSled() && !sledRequest;
  if(exitOpen()||skippingOpen()||root.dataset.photo==='true'||(sledLocked()&&!waitingInvite)||stargazing)return;
  if (saving && panel === 'profile') return;
  if (!ready && name !== 'help') return;
  dismissReturnSummary();
  rememberComposeDraft(); if (panel === 'report' && name !== 'report') { guestReporter?.dispose(); guestReporter = null; reportTarget = null; } if (name !== 'recovery') recoveryBackup = null; suppressDockGuidance(); mining.cancel();
  emoteMenu?.close();
  closeCameraMenu(); closeChatMenu();
  harborAudio.play('open');
  stopWalking(); if (!panel) lastFocus = opener;
  panel = name; panelScope.advance(name,id);root.dataset.panel = name; selectedId = id; saving = false; $('#sea-sheet-feedback').hidden=true;world?.setControlsLocked(true,{preserveEmote:['explore','places','social'].includes(name)}); chrome.inert = true; $('#sea-world').inert = true; cover.hidden = false; $('#sea-notice').hidden = true;
  world?.setPaused(document.hidden || name === 'mining-info');
  if (name === 'profile') profileDraft = { ...me, badge: badgeById(me.badge)?.id || badgeForGuest(me.id).id };
  if (name === 'invite') {
    meetLinkSelected = id === 'meet';
    if (meetRequest && !isCurrentMeetSpot(meetRequest.anchor)) finishMeetRequest();
    if (meetInvite && !isCurrentMeetSpot(meetInvite.anchor)) clearMeetLink();
  }
  renderPanel();
  sheetBody.scrollTop = 0;
  const ownsPanel=panelScope.capture();
  requestAnimationFrame(() => {
    if (!ownsPanel()) return;
    const close = cover.querySelector('.sea-sheet-close');
    if (name === 'invite' || name === 'sled-result') {
      close.focus({ preventScroll: true });
      return;
    }
    let target = sheetBody.querySelector('[role="tab"][aria-selected="true"]') || sheetBody.querySelector('input,textarea,button') || close;
    if (shortTouchLandscape.matches && target.matches('textarea, input:not([readonly]):not([type="radio"]):not([type="checkbox"])')) target = close;
    target.focus({ preventScroll: true });
  });
}
function paragraph(text, className = 'sea-copy') { return el('p', className, text); }
function choices(items, name, selected, className = 'sea-color-options') {
  const group = el('fieldset', className); const legend = el('legend', 'sea-label', name === 'sea-gender' ? '내 캐릭터' : name === 'sea-greeting' ? '친구에게 건넬 한마디' : name === 'sea-avatar-color' ? '이름표와 발밑 표시색' : name === 'sea-badge' ? '이름표의 그림' : '종이배 색'); group.append(legend);
  for (const [key, label] of items) {
    const wrapper = el('label', 'sea-choice'); const input = document.createElement('input'); input.type = 'radio'; input.name = name; input.value = key; input.checked = selected === key; input.setAttribute('aria-label', label); wrapper.append(input);
    if (name === 'sea-gender') { const preview = el('img', 'sea-avatar-preview'); preview.src = '/sea/characters/osey-' + key + '-preview-v1.webp'; preview.alt = ''; preview.width = 120; preview.height = 128; wrapper.append(preview); }
    if (name === 'sea-badge') { const emoji = el('span', 'sea-badge-emoji', badgeById(key)?.emoji || ''); emoji.setAttribute('aria-hidden', 'true'); wrapper.append(emoji); }
    if (palette[key]) wrapper.append(colorDot(key)); wrapper.append(el('span', '', label)); group.append(wrapper);
  }
  return group;
}
function showInlineError(message) { let node = sheetBody.querySelector('.sea-error'); if (!node) { node = el('p', 'sea-error'); node.id = 'sea-inline-error'; node.setAttribute('role', 'alert'); sheetBody.append(node); } node.textContent = message; node.scrollIntoView({ block: 'nearest', behavior: 'auto' }); }
function placeChoices(showPlaceNames) {
  const places = el('div', 'sea-menu-grid');
  for (const place of EXPLORE_DESTINATIONS) {
    const node = button('', showPlaceNames ? place.place : place.label, 'sea-menu-item sea-place-choice');
    node.dataset.go = place.id;
    node.append(el('span', 'sea-place-description', showPlaceNames ? place.label : place.place + ' · 바로 이동'));
    const currentZone = zone === 'mine' ? 'mining' : zone;
    if (place.id === (nearDock ? 'dock' : currentZone)) node.setAttribute('aria-current', 'location');
    places.append(node);
  }
  const skipping = button('skipping', '물수제비', 'sea-menu-item sea-place-choice');
  skipping.append(el('span', 'sea-place-description', '달빛바다 · 바로 시작'));
  places.append(skipping);
  const eveningPlace=button('evening','저녁 바다','sea-menu-item sea-place-choice');
  eveningPlace.append(el('span','sea-place-description','해변 전망대'));
  const sledPlace = button('', '모래언덕 썰매장', 'sea-menu-item sea-place-choice');
  sledPlace.dataset.go = 'sled';
  sledPlace.append(el('span', 'sea-place-description', '썰매 출발 지점'));
  places.append(eveningPlace, sledPlace);
  const photoPlace = button('photo', '해변 사진관', 'sea-menu-item sea-place-choice');
  photoPlace.append(el('span', 'sea-place-description', '친구와 사진 남기기'));
  places.append(photoPlace);
  return places;
}
function renderPanel() {
  const active = document.activeElement;
  const restoreFocus = sheetBody.contains(active) || sheetFooter.contains(active);
  const focusKey = { id: active?.id, boat: active?.dataset?.boat, action: active?.dataset?.action };
  rememberComposeDraft(); disposeMuseum(); sheetBody.replaceChildren();
  sheetFooter.replaceChildren(); sheetFooter.hidden = true;
  if (panel === 'sled-inbox') {
    sheetTitle.textContent = '도전 결과함';
    renderSledInbox({ body: sheetBody, state: sledInbox.getState(), canStart: connected && snapshotEpoch === socketEpoch,
      onCounter: (id, version) => { void counterSledResult(id, version); }, onAcknowledge: () => { void sledInbox.acknowledge(); }, onRetry: () => { void sledInbox.load(); } });
    sheetBody.append(button('sled-records', '내 썰매 기록 보기', 'sea-menu-help'));
  } else if (panel === 'wardrobe') {
    sheetTitle.textContent = '내 꾸미기';
    renderWardrobe(sheetBody, wardrobeState, { onEquip: equipWardrobe, busy: wardrobeBusy, error: wardrobeError });
    if (wardrobeError) { sheetFooter.append(button('wardrobe-retry', '선물 다시 확인하기', 'sea-secondary')); sheetFooter.hidden = false; }
  } else if (panel === 'sled-records') {
    sheetTitle.textContent = selectedId ? '친구 썰매 기록 도전' : '내 썰매 기록';
    renderSledRecords({ body: sheetBody, footer: sheetFooter, best: sledBest, challenge: sledChallenge, playerId: me?.id,
      busy: sledRecordsBusy, error: sledRecordsError, onShare: createSledChallenge, onStart: startSledChallenge, onRetry: () => openSledRecords(selectedId) });
    const url = sledChallengeUrl();
    if (url) {
      const input = el('input', 'sea-readonly-link'); input.id = 'sea-sled-challenge-link'; input.readOnly = true; input.value = url; input.setAttribute('aria-label', '썰매 도전 링크');
      const actions = el('div', 'sea-menu-grid');
      actions.append(button('sled-link-copy', '도전 링크 복사', 'sea-secondary'));
      if (navigator.share) actions.append(button('sled-link-share', '도전장 보내기', 'sea-secondary'));
      sheetBody.append(input, actions);
    }
    sheetBody.append(paragraph('친구가 내 기록에 도전하면 도전 결과함에서 결과를 확인할 수 있어요.', 'sea-note'));
    sheetBody.append(button('sled-inbox', sledInboxLabel(), 'sea-menu-help'));
    sheetFooter.hidden = !sheetFooter.children.length;
  } else if (panel === 'sled') {
    sheetTitle.textContent = '모래언덕 썰매';
    sheetBody.append(paragraph('친구와 나란히 출발해 결승선까지 달려요. 방향을 조절하면 경로와 기록이 달라져요.'));
    sheetBody.append(button('sled-invite', '출발 지점으로 친구 초대', 'sea-menu-item'));
    sheetBody.append(button('sled-records', '내 최고 기록·친구 도전', 'sea-menu-item'));
    sheetFooter.append(button('sled-ready', '친구와 경주'), button('sled-solo', '혼자 타기', 'sea-secondary'));
    sheetFooter.hidden = false;
  } else if (panel === 'sled-result') {
    sheetTitle.textContent = '썰매 경주 결과';
    renderSledResult();
  } else if (panel === 'mining-rewards') {
    sheetTitle.textContent = '채굴 보상 사용하기';
    sheetBody.append(paragraph('체험 코인으로 물수제비를 하거나, 채굴의 빛을 종이배에 담아 보세요.'));
    const actions = el('div', 'sea-menu-grid');
    const skip = button('mining-skip', '물수제비', 'sea-menu-item sea-place-choice');
    const coins = skippingGame?.getState()?.skipping?.coins || 0;
    skip.append(el('span', 'sea-place-description'));
    const boat = button('mining-dock', '빛 담은 종이배', 'sea-menu-item sea-place-choice');
    boat.append(el('span', 'sea-place-description'));
    actions.append(skip, boat);
    sheetBody.append(actions);
    refreshMiningRewardChoices(coins);
  } else if (panel === 'map') {
    sheetTitle.textContent = '전체 지도';
    const position = world?.getPosition();
    const context = getInteraction();
    const map = createHarborMap({ position, zone, benchId: context.benchId, onDestination: chooseMapDestination });
    sheetBody.append(map.element);
  } else if (panel === 'evening') {
    sheetTitle.textContent = '저녁 바다';
    renderEveningPanel({body:sheetBody,footer:sheetFooter,button,paragraph,evening,memoryId:selectedId,nearby:isAtEveningLookout(world?.getPosition()),connected,busy:eveningBusy,error:eveningError});
  } else if (panel === 'boat-replies' || panel === 'boat-reply-invite') {
    sheetTitle.textContent = '답장 종이배';
    sheetBody.append(panel === 'boat-replies' ? boatRepliesUi.renderInbox() : boatRepliesUi.renderInvite(selectedId));
  } else if (panel === 'verification') {
    sheetTitle.textContent = '친구와 블록 검증';
    sheetBody.append(paragraph('서로 다른 노드에서 같은 체험용 블록을 확인해 보세요. 검증이 끝난 노드마다 광장에 불이 켜져요.'));
    const nodes = el('div', 'sea-verification-cards');
    const near = nearbyBlockVerificationNode(world?.getPosition());
    const results = blockVerification?.results || [];
    const hasVerified = results.some(result => result.playerId === me?.id);
    for (const node of Object.values(BLOCK_VERIFICATION_NODES)) {
      const result = results.find(entry => entry.nodeId === node.id);
      const card = el('div', 'sea-verification-card');
      card.dataset.valid = String(Boolean(result));
      const detail = el('div');
      detail.append(el('strong', '', node.label + ' 노드'), paragraph(result ? (result.playerId === me?.id ? '내 검증 통과' : '검증 통과') : '검증 대기'));
      const isNear = near?.id === node.id;
      const action = button(isNear ? 'verify-block' : 'walk-block-node', result ? '검증 완료' : isNear ? '검증하기' : node.label + ' 노드로 걷기', isNear ? 'sea-primary' : 'sea-menu-item');
      action.id = 'sea-verify-' + node.id;
      action.dataset.node = node.id;
      action.disabled = Boolean(result || verifyingNode || hasVerified || (isNear && !connected));
      card.append(detail, action); nodes.append(card);
    }
    const status = paragraph(results.length === 2 ? '두 노드가 같은 블록을 검증했어요.' : results.length === 1 ? '한 노드의 불이 켜졌어요. 다른 노드에서 확인해 주세요.' : '앞의 A·B 표지로 가면 검증 버튼이 나타나요.', 'sea-storage-note');
    status.setAttribute('role', 'status');
    sheetBody.append(nodes, status);
    sheetFooter.append(button('invite-meet', '이 자리로 친구 초대', 'sea-secondary'));
    sheetFooter.hidden = false;
  } else if (panel === 'brand') {
    sheetTitle.textContent = '달빛별모래';
    const choices = el('div', 'sea-brand-choices');
    choices.append(
      button('back-to-entrance', '입장 화면으로 돌아가기', 'sea-menu-item'),
      button('confirm-site', '오세이 사이트로 돌아가기', 'sea-menu-item'),
    );
    sheetBody.append(choices);
  } else if (panel === 'places') {
    sheetTitle.textContent = '장소 이동';
    sheetBody.append(placeChoices(true));
    if (visitingAnotherBeach()) sheetBody.append(button('return-home-beach', '내 해변으로 돌아가기', 'sea-menu-help'));
  } else if (panel === 'explore') {
    sheetTitle.textContent = '장소와 설정';
    renderExploreMenu({ body:sheetBody, category:exploreCategory, onCategory:selectExploreCategory, createAction:button,
      atmosphere, currentPlace:nearDock ? 'dock' : zone === 'mine' ? 'mining' : zone,
      visiting:visitingAnotherBeach(), hasMiningGlow:mining.getState().available,
      soundEnabled:harborAudio.isEnabled(), museumResume:Boolean(readMuseumBookmark()), inboxLabel:sledInboxLabel() });
  } else if (panel === 'social') {
    sheetTitle.textContent = '표현과 인사';
    const objective = el('section', 'sea-friend-objective'); objective.setAttribute('aria-label', '친구와 인사 목표'); objective.append(el('h3', '', '서로 인사 주고받기'), paragraph('', 'sea-note')); objective.lastChild.id = 'sea-friend-objective-status'; sheetBody.append(objective); refreshFriendObjective();
    if (![...players.keys()].some(id => id !== me.id && !socialVisibility.isHidden(id))) sheetBody.append(button('invite', '같은 해변으로 친구 초대', 'sea-menu-help'));
    const poses = el('div', 'sea-social-grid'); poses.setAttribute('aria-label', '표현 선택');
    for (const emote of EMOTES) { const node = button('', emote.label, 'sea-menu-item'); node.dataset.emote = emote.id; node.disabled = !['idle', 'emote'].includes(avatarAction); node.setAttribute('aria-pressed', String(activeEmote?.id === emote.id)); poses.append(node); }
    sheetBody.append(el('h3', 'sea-menu-label', '마음 표현하기'), poses);
    if (activeEmote) sheetBody.append(button('stop-emote', '표현 멈추기', 'sea-menu-help'));
    const phrases = el('div', 'sea-social-grid'); phrases.setAttribute('aria-label', '짧은 인사 선택');
    for (const phrase of QUICK_PHRASES) { const node = button('', phrase.label, 'sea-menu-item'); node.dataset.quickPhrase = phrase.id; node.disabled = !connected || Date.now() - lastQuickChatAt < 1000; phrases.append(node); }
    sheetBody.append(el('h3', 'sea-menu-label', '한마디 건네기'), phrases, paragraph('고르면 같은 해변의 친구들에게 보여요.', 'sea-note'));
  } else if (panel === 'profile') {
    sheetTitle.textContent = '해변에서 쓸 이름과 모습';
    sheetBody.append(paragraph(invited && !hasChosenProfile() ? '이름과 모습을 고르면 친구가 보낸 초대 내용을 확인할 수 있어요.' : '회원가입 없이 시작해요. 지금 모습 그대로 들어가도 되고, 나중에 바꿀 수 있어요.'));
    const nameGroup = el('div', 'sea-name-group'); nameGroup.id = 'sea-name-group';
    const label = el('label', 'sea-label', '해변에서 사용할 이름'); label.htmlFor = 'sea-name-input';
    const input = el('input', 'sea-input'); input.id = 'sea-name-input'; input.value = profileDraft.nickname; input.maxLength = 32; input.autocomplete = 'nickname'; input.enterKeyHint = 'done'; input.setAttribute('aria-describedby', 'sea-name-help sea-name-error');
    const nameHelp = paragraph('이름은 1~16자로 적어 주세요.', 'sea-name-help'); nameHelp.id = 'sea-name-help';
    const nameError = paragraph('', 'sea-name-error'); nameError.id = 'sea-name-error'; nameError.hidden = true; nameError.setAttribute('role', 'alert');
    input.addEventListener('input', () => { input.removeAttribute('aria-invalid'); nameError.hidden = true; });
    input.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || isImeKeyEvent(event) || event.defaultPrevented || event.repeat || saving) return;
      event.preventDefault();
      saveProfile(sheetFooter.querySelector('[data-action="save-profile"]'));
    });
    nameGroup.append(label, input, nameHelp, nameError);
    sheetBody.append(nameGroup, choices([['male', '남자 캐릭터'], ['female', '여자 캐릭터']], 'sea-gender', profileDraft.gender, 'sea-profile-grid'));
    sheetBody.append(choices(Object.entries(palette).map(([key, value]) => [key, value.label]), 'sea-avatar-color', profileDraft.color));
    sheetBody.append(choices(BADGES.map(value => [value.id, value.label]), 'sea-badge', profileDraft.badge, 'sea-badge-options'));
    sheetBody.append(paragraph('같은 브라우저에서 기록이 이어집니다. 다른 기기에서 쓰려면 복구 코드를 미리 보관해 주세요.', 'sea-storage-note'), button('recovery', '다른 기기 기록 가져오기', 'sea-menu-help'));
    sheetFooter.append(button('save-profile', '이 모습으로 시작하기')); sheetFooter.hidden = false;
  } else if (panel === 'player') {
    sheetTitle.textContent = '가까이 있는 여행자';
    const player = players.get(selectedId);
    if (!player) { sheetBody.append(paragraph('이 여행자는 해변을 떠났어요.')); return; }
    const identity = el('div', 'sea-player-identity');
    const character = ['male', 'female'].includes(player.gender) ? player.gender : 'male';
    const preview = el('img', 'sea-player-preview'); preview.src = '/sea/characters/osey-' + character + '-preview-v1.webp'; preview.alt = ''; preview.width = 100; preview.height = 112;
    const detail = el('div', 'sea-player-detail');
    detail.append(el('h3', 'sea-player-name', socialVisibility.isHidden(player.id) ? '숨긴 여행자' : player.nickname), paragraph((character === 'female' ? '여자 캐릭터' : '남자 캐릭터') + ' · ' + player.id.slice(-4).toUpperCase(), 'sea-player-meta'));
    const marker = el('p', 'sea-player-marker'); marker.append(colorDot(player.color), el('span', '', '이름표 색 · ' + (palette[player.color]?.label || palette.blue.label)));
    const badge = badgeById(player.badge) || badgeForGuest(player.id);
    const badgeLine = el('p', 'sea-player-marker'); const emoji = el('span', 'sea-badge-emoji', badge.emoji); emoji.setAttribute('aria-hidden', 'true'); badgeLine.append(emoji, el('span', '', '이름표 그림 · ' + badge.label));
    detail.append(marker, badgeLine); identity.append(preview, detail); sheetBody.append(identity);
    const greet = button('greet-player', '인사 건네기'); greet.disabled = !connected || socket?.readyState !== WebSocket.OPEN;
    sheetFooter.append(greet); sheetFooter.hidden = false;
    sheetBody.append(button('report-player', '이 여행자 신고하기', 'sea-danger'));
    sheetBody.append(paragraph('숨기면 내 화면에서 이 여행자의 이름·인사·표현이 감춰져요. 캐릭터와 이동은 계속 보여요.', 'sea-note'), button('toggle-player-hidden', socialVisibility.isHidden(player.id) ? '이 여행자 다시 보기' : '이 여행자 인사·표현 숨기기', 'sea-secondary'));
  } else if (panel === 'report') {
    sheetTitle.textContent = '여행자 신고';
    const state = guestReporter?.getState();
    if (!state || !reportTarget) { sheetBody.append(paragraph('신고 대상을 다시 선택해 주세요.')); return; }
    if (state.status === 'received') {
      sheetBody.append(el('h3','sea-menu-label','신고를 접수했어요'), paragraph('운영자가 신고를 확인할 수 있도록 전달됐어요. 신고했다고 바로 이용이 제한되는 것은 아니에요.'), paragraph('불편한 여행자의 인사와 표현은 내 화면에서 먼저 숨길 수 있어요.','sea-note'));
      sheetFooter.append(button('close','해변으로 돌아가기'));sheetFooter.hidden=false;
    } else {
      sheetBody.append(paragraph('대상 · '+reportTarget.nickname),paragraph('사유를 고르면 이 해변과 여행자의 공개 정보가 운영자에게 전달됩니다. 종이배 속 글과 복구 코드는 포함되지 않아요.','sea-note'));
      const reasons=el('fieldset','sea-report-reasons');reasons.append(el('legend','sea-label','신고 사유'));
      for(const reason of REPORT_REASONS){const label=el('label','sea-report-choice'),input=el('input');Object.assign(input,{id:'sea-report-reason-'+reason.id,type:'radio',name:'sea-report-reason',value:reason.id,checked:state.reason===reason.id,disabled:state.status!=='editing'});label.append(input,el('span','',reason.label));reasons.append(label);}
      sheetBody.append(reasons);
      if(state.error)showInlineError(state.error);
      const submit=button('submit-report',state.busy?'신고를 보내는 중…':state.status==='error'?'같은 내용으로 다시 시도':'운영자에게 신고 보내기');submit.disabled=state.busy||!REPORT_REASONS.some(value=>value.id===state.reason);sheetFooter.append(submit);sheetFooter.hidden=false;
    }
  } else if (panel === 'compose') {
    sheetTitle.textContent = '내 종이배에 담을 마음';
    sheetBody.append(paragraph('마음과 종이배 색을 고른 뒤 아래 버튼을 눌러 주세요.', 'sea-compose-guide'));
    sheetBody.append(paragraph('띄운 배와 글은 저장됩니다. 새로고침해도 ‘내 종이배’에서 다시 찾아 읽을 수 있어요.'));
    const label = el('label', 'sea-label', '배에 담을 마음 · 선택'); label.htmlFor = 'sea-letter-input';
    const input = el('textarea', 'sea-textarea'); input.id = 'sea-letter-input'; input.rows = 3; input.value = composeDraft.text; input.placeholder = '오늘의 마음을 적어 주세요. 비워 두어도 괜찮아요.'; input.autocomplete = 'off'; input.spellcheck = false;
    const counter = el('p', 'sea-counter'); counter.append(el('span', '', String([...composeDraft.text].length))); counter.firstChild.id = 'sea-letter-count'; counter.append(' / 80');
    const fields = el('div', 'sea-compose-fields');
    const message = el('div'); message.append(label, input, counter);
    const style = el('div'); style.append(choices(Object.entries(palette).map(([key, value]) => [key, value.label]), 'sea-paper-color', paperColor));
    const glowOption = el('label', 'sea-mining-glow-option'); glowOption.id = 'sea-mining-glow-option';
    const glow = el('input'); glow.type = 'checkbox'; glow.id = 'sea-mining-glow'; glow.checked = composeDraft.useMiningGlow;
    const glowCopy = el('span'); glowCopy.append(el('span', 'sea-mining-glow-label', '채굴의 빛 담기'), el('span', 'sea-mining-glow-help', '이 배 한 척에 빛을 담아요. 선택하지 않아도 배를 띄울 수 있어요.'));
    glowOption.append(glow, glowCopy); style.append(glowOption); fields.append(message, style); sheetBody.append(fields);
    renderMining(mining.getState());
    sheetBody.append(paragraph('배의 색과 번호는 같은 해변의 사람들에게 보이지만, 글은 비공개로 저장돼요. 저장한 배에서 답장 링크를 만들 수 있어요. 초대 링크에는 글이 담기지 않아요.', 'sea-storage-note'));
    sheetFooter.append(button('launch', '종이배 저장하고 띄우기')); sheetFooter.hidden = false;
  } else if (panel === 'mining-info') {
    sheetTitle.textContent = '비트코인 박물관';
    museumView = createBitcoinMuseum({ document, bookmark: readMuseumBookmark(), ...(selectedId ? { initialSection: museumSectionForExhibit(selectedId), ...(['nodes','relay','work'].includes(selectedId) ? { initialStep: {nodes:2,relay:1,work:0}[selectedId] } : {}) } : {}), onBookmarkChange: saveMuseumBookmark, reducedMotion: reducedMotion.matches,
      onSectionChange: section => { selectedId = { network: 'nodes', blocks: 'blocks', history: 'history' }[section]; sheetBody.scrollTop = 0; } });
    sheetBody.append(museumView.element); sheetBody.scrollTop = 0;
  } else if (panel === 'fleet') {
    sheetBody.append(button('boat-replies', replyInboxLabel(), 'sea-menu-item'));
    if (visitingAnotherBeach()) sheetBody.append(button('return-home-beach', '내 해변으로 돌아가기', 'sea-menu-help'));
    sheetTitle.textContent = '이 해변의 내 종이배'; const mine = ownBoats();
    if (!mine.length) { const empty = el('div', 'sea-empty'); empty.append(paragraph('아직 내가 띄운 배가 없어요. 달빛선착장에서 첫 배를 띄워 볼까요?')); sheetBody.append(empty, button('go-dock', '달빛선착장으로 바로 이동')); }
    else {
      sheetBody.append(paragraph('내 배의 번호와 색을 확인하고, 배에 담았던 글을 다시 읽어 보세요.'));
      const list = el('div', 'sea-list'); for (const boat of mine) { const row = el('button', 'sea-boat-row'); row.type = 'button'; row.dataset.boat = boat.id; const text = el('span'); text.append(el('span', 'sea-boat-title', '나의 종이배 ' + displayNumber(boat.number)), el('span', 'sea-boat-meta', palette[boat.color].label + ' · ' + statusText(boat))); if (publicBoatEffect(boat)) text.append(el('span', 'sea-boat-effect', '채굴의 빛')); row.append(colorDot(boat.color), text, el('span', 'sea-own-tag', '내 배')); list.append(row); } sheetBody.append(list);
    }
    sheetBody.append(paragraph('이 목록은 현재 해변에 저장한 내 배입니다. 같은 브라우저에서는 자동으로 이어집니다.', 'sea-note'), button('recovery', '내 기록 복구 코드 보관하기', 'sea-menu-help'));
  } else if (panel === 'boat') {
    const boat = ownRecords.get(selectedId); sheetTitle.textContent = boat ? '나의 종이배 ' + displayNumber(boat.number) : '내 배를 불러오는 중';
    if (!boat) { sheetBody.append(paragraph('저장된 글을 확인하고 있어요.')); return; }
    const owner = el('p', 'sea-detail-meta'); owner.append(el('span', 'sea-own-tag', '내 배'), el('span', '', me.nickname), colorDot(boat.color), el('span', '', palette[boat.color].label));
    if (publicBoatEffect(boat)) owner.append(el('span', 'sea-boat-effect', '채굴의 빛'));
    const letter = paragraph(boat.text || '아무 말 없이 띄운 배예요.', 'sea-letter');
    const info = el('div', 'sea-detail-meta'); info.append(el('span', '', statusText(boat)), el('span', '', new Date(boat.createdAt).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })));
    sheetBody.append(owner, letter, info, boatRepliesUi.renderOwner(boat.id), button('locate', '이 배가 있는 곳 보기'), button('delete-question', '배와 글 지우기', 'sea-danger'));
    const confirm = el('div', 'sea-confirm'); confirm.hidden = true; confirm.append(paragraph('저장한 배와 글을 지울까요? 지운 뒤에는 다시 읽을 수 없어요.')); const actions = el('div', 'sea-row-actions'); actions.append(button('delete-cancel', '취소', 'sea-secondary'), button('delete-confirm', '배와 글 지우기', 'sea-danger')); confirm.append(actions); sheetBody.append(confirm);
  } else if (panel === 'invite') {
    sheetTitle.textContent = '같은 해변으로 친구 초대';
    const card = el('div', 'sea-invite-card'); const brand = el('div', 'sea-brand-lockup sea-invite-brand'); const logo = document.createElement('img'); logo.src = '/sea/assets/brand/moonlight-symbol.svg'; logo.className = 'sea-platform-symbol'; logo.alt = ''; logo.width = 36; logo.height = 36; brand.append(logo, el('span', '', '오세이 · 달빛별모래')); card.append(brand, paragraph(greetings[greeting]), el('span', '', '달빛별모래에서 같이 놀아요')); sheetBody.append(card);
    const input = el('input', 'sea-readonly-link'); input.id = 'sea-invite-link'; input.readOnly = true; input.setAttribute('aria-label', '친구 초대 링크');
    const meetRow = el('div', 'sea-meet-invite');
    const meetStatus = paragraph('', 'sea-note'); meetStatus.id = 'sea-meet-status'; meetStatus.setAttribute('role', 'status');
    meetRow.append(meetStatus, button('create-meet', '이 자리 링크 만들기', 'sea-menu-item'));
    sheetBody.append(meetRow, input, choices(Object.entries(greetings), 'sea-greeting', greeting));
    sheetBody.append(paragraph('친구가 이 링크로 들어오면 같은 해변에 나타나요. 이름과 캐릭터 위치, 배의 겉모습은 서로 보이고 배 속 글은 공유되지 않아요.', 'sea-storage-note'));
    const inviteActions = el('div', 'sea-invite-actions');
    const share = button('native-share', '초대장 보내기'); share.setAttribute('aria-label', '친구에게 초대장 보내기');
    const copy = button('copy-invite', '링크 복사', 'sea-secondary'); copy.setAttribute('aria-label', '초대 링크 복사');
    inviteActions.append(share, copy); sheetFooter.append(inviteActions); sheetFooter.hidden = false;
    refreshMeetInvite();
  } else if (panel === 'quality') {
    sheetTitle.textContent = '화질과 성능';
    sheetBody.append(paragraph('움직임이 버벅이거나 기기가 뜨거우면 절전을 선택해 보세요.'));
    const modes = el('fieldset', 'sea-quality-options'); modes.append(el('legend', 'sea-label', '화면 품질'));
    for (const [value,label,description] of [['auto','자동','화면 움직임에 맞춰 해상도를 조절해요.'],['clear','선명','화면을 또렷하게 보여줘요.'],['save','절전','해상도를 낮춰 그리기 부담을 줄여요.']]) {
      const choice = el('label', 'sea-quality-choice'); const input = el('input'); Object.assign(input,{type:'radio',name:'sea-quality',value,checked:qualityMode===value});
      const text = el('span'); text.append(el('strong','',label),el('span','sea-place-description',description)); choice.append(input,text); modes.append(choice);
    }
    const report = el('output','sea-quality-report'); report.id = 'sea-quality-report'; report.setAttribute('aria-label','현재 화면 측정');
    sheetBody.append(modes,report,paragraph('이 기기에서 화면을 그리는 간격으로 추정한 값이에요. 발열·배터리 측정값은 아니에요. 다른 화면을 보거나 전시를 읽는 동안에는 측정을 멈춰요.','sea-note')); refreshQualityReport();
  } else if (panel === 'recovery') {
    sheetTitle.textContent = '기록 백업·복구';
    sheetBody.append(paragraph('이 해변의 캐릭터와 종이배를 다른 기기에서도 이어갈 수 있어요.'));
    sheetBody.append(el('h3','sea-menu-label','현재 기록 보관하기'),paragraph('코드를 아는 사람은 이 해변의 내 배와 글을 열 수 있어요. 초대 링크와 함께 보내지 말고 안전한 곳에 보관해 주세요.','sea-storage-note'));
    if (recoveryBackup) {
      const label = el('label','sea-label','내 복구 코드'); label.htmlFor='sea-recovery-code';
      const code = el('input','sea-input sea-recovery-code'); Object.assign(code,{id:'sea-recovery-code',readOnly:true,value:recoveryBackup.code,autocomplete:'off',spellcheck:false});
      sheetBody.append(label,code,button('recovery-copy','복구 코드 복사'),paragraph('유효기간: '+new Date(recoveryBackup.expiresAt).toLocaleDateString('ko-KR')+' · 한 번만 사용할 수 있어요.','sea-note'));
    } else sheetBody.append(button('recovery-create','복구 코드 만들기','sea-secondary'));
    sheetBody.append(paragraph('코드에는 원래 해변을 찾는 정보도 들어 있어요. 다른 기기에서 이 코드를 입력하면 원래 해변의 기록을 가져와요. 코드는 30일 동안 한 번 사용할 수 있어요. 새 코드를 만들면 이전 코드는 사용할 수 없습니다. 이 화면을 닫으면 코드를 다시 보여주지 않아요.','sea-note'));
    const divider=el('hr','sea-settings-divider');sheetBody.append(divider,el('h3','sea-menu-label','다른 기기 기록 가져오기'),paragraph('기록을 남기기 전에 복구해 주세요. 이 브라우저에 이미 이름을 바꾸거나 배·채굴 기록을 남겼다면 기록이 없는 다른 브라우저에서 열어 주세요.','sea-note'));
    const label=el('label','sea-label','보관한 복구 코드');label.htmlFor='sea-recovery-input';
    const input=el('input','sea-input sea-recovery-code');Object.assign(input,{id:'sea-recovery-input',type:'password',maxLength:160,autocomplete:'off',spellcheck:false,placeholder:'osey-로 시작하는 코드'});
    sheetBody.append(paragraph('복구한 해변을 이 기기의 ‘내 해변’으로 설정해요. 예전에 만든 짧은 코드는 원래 해변에 들어온 뒤 입력해 주세요.','sea-note'));
    sheetBody.append(label,input,button('recovery-redeem','내 기록 가져오기','sea-secondary'));
  } else if (panel === 'connection') {
    sheetTitle.textContent = '해변 연결 상태';
    const status=el('p','sea-storage-note');status.id='sea-connection-detail';sheetBody.append(status);refreshConnectionDetail();
    sheetBody.append(button('reconnect','다시 연결하기'),paragraph('연결이 끊기면 자동으로 다시 연결해요. 연결이 돌아오기 전에는 배를 저장하거나 채굴 보상을 받을 수 없어요.','sea-note'),button('new-beach','새 해변으로 가기','sea-secondary'),paragraph('새 해변은 지금 해변과 다른 공간이에요. 기존 해변의 주소를 보관하면 다시 찾아올 수 있어요.','sea-note'));
    checkRoomCapacity(socketEpoch);
  } else if (panel === 'help') {
    sheetTitle.textContent = '달빛별모래 이용 방법';
    sheetBody.append(paragraph('‘표현’ 버튼이나 G 키로 손 흔들기, 환호, 춤, 웃음, 하트, 시무룩을 선택할 수 있어요. 숫자 1~6으로 바로 선택하고, 이동·점프 또는 Esc 키로 멈출 수 있습니다. 앉아 있거나 점프하는 동안에는 표현을 선택할 수 없어요.'));
    sheetBody.append(paragraph('‘한마디’ 버튼에서 짧은 인사를 고르면 머리 위에 말풍선이 나타나요. 같은 해변의 친구들도 볼 수 있어요.'));
    sheetBody.append(paragraph('장소 버튼을 누르면 기다리지 않고 바로 이동해요. ‘달빛파크’에서는 채굴 바위 앞으로 이동해요. 채굴 체험에서는 8초 동안 곡괭이 작업, 블록 후보 발견, 노드 확인을 경험해요. 체험을 마치면 종이배 한 척에 담을 빛이 생겨요. 채굴 체험, 네트워크 정원, 블록 산책로의 안내판은 가까이에서 E 키나 ‘안내판 읽기’로 읽을 수 있어요. 이동·점프 또는 ‘멈추기’로 언제든 채굴을 멈출 수 있어요. 빛은 하나만 보관하며, 실제 BTC는 지급되지 않아요.'));
    sheetBody.append(button('mining-overview', '달빛파크 전체 보기', 'sea-secondary'));
    for (const text of ['모바일에서는 왼쪽 아래 조이스틱을 원하는 방향으로 밀어 이동해요. 손을 떼면 멈추고, 걷기 버튼으로 달리기를 켤 수 있어요. 오른쪽의 점프로 뛰고, 빈 화면을 끌면 시점이 돌아갑니다. 컴퓨터에서는 WASD나 방향키로 걷고 Shift를 함께 누르면 달립니다. Space로 점프할 수 있어요.', '가까운 여행자 앞에서 E 키를 누르면 이름과 캐릭터를 확인할 수 있어요. 모바일에서는 여행자를 누르거나 ‘여행자 확인’ 버튼을 눌러 보세요.', '장소 메뉴의 ‘벤치’를 누르면 빈 벤치 앞으로 바로 이동해 앉습니다. 해변의 벤치를 직접 누르면 걸어가 앉아요. 가까이에서는 E 키나 ‘벤치에 앉기’ 버튼으로 앉고, 다시 E 키나 ‘일어나기’ 버튼을 누르면 일어납니다.', '‘달빛선착장’ 버튼을 누르면 캐릭터가 달빛선착장으로 바로 이동하고, 도착하면 종이배 작성창이 열려요. 마음과 색을 고르고 ‘종이배 저장하고 띄우기’를 눌러 주세요. 창을 닫은 뒤에는 E 키나 ‘종이배 띄우기’ 버튼으로 다시 열 수 있어요. ‘낮 · 노을 · 밤’으로 바다 풍경도 바꿔 보세요.', '이름표의 ‘나’가 내 캐릭터를 가리켜요. 상단의 내 이름을 누르면 캐릭터와 이름, 이름표의 그림과 색을 바꿀 수 있습니다.', '배와 글은 서버에 저장되어 새로고침해도 남아요. 글을 읽고 지우는 권한은 현재 브라우저의 비회원 기록 쿠키로 확인합니다. 쿠키를 지우거나 다른 기기에서 접속할 때는 미리 보관한 복구 코드가 필요해요.', '초대 링크를 아는 사람은 같은 해변에 들어올 수 있어요. 초대 링크에는 글이나 내 기록을 관리하는 정보가 담기지 않습니다.']) sheetBody.append(paragraph(text));
    const sound = el('div', 'sea-sound-settings');
    sound.append(paragraph('소리를 켜면 파도와 바람, 버튼과 캐릭터 동작에 맞춘 효과음이 들려요. 다른 화면으로 이동하면 소리가 잠시 멈춥니다.'));
    const toggle = button('sound', harborAudio.isEnabled() ? '소리 끄기' : '소리 켜기', 'sea-secondary');
    toggle.setAttribute('aria-pressed', String(harborAudio.isEnabled())); sound.append(toggle);
    const label = el('label', '', '소리 크기'); label.htmlFor = 'sea-volume';
    const output = el('output', '', Math.round(harborAudio.getVolume() * 100) + '%'); output.id = 'sea-volume-value'; output.htmlFor = 'sea-volume'; label.append(output);
    const slider = el('input'); Object.assign(slider, { id: 'sea-volume', type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(harborAudio.getVolume() * 100)) });
    sound.append(label, slider); sheetBody.append(sound);
  }
  if (restoreFocus) {
    const replacement = [...sheetBody.querySelectorAll('button,input,textarea'), ...sheetFooter.querySelectorAll('button')].find(node => !node.disabled && (
      (focusKey.id && node.id === focusKey.id) || (focusKey.boat && node.dataset.boat === focusKey.boat) || (focusKey.action && node.dataset.action === focusKey.action)));
    (replacement || cover.querySelector('.sea-sheet-close')).focus({ preventScroll: true });
  }
}
function refreshFriendObjective() {
  const node=$('#sea-friend-objective-status');if(!node)return;
  const state=friendObjective.getState();
  const copy={waiting:HARBOR_JOURNEY_COPY.friendWaiting,sent:HARBOR_JOURNEY_COPY.friendSent,received:HARBOR_JOURNEY_COPY.friendReceived,complete:HARBOR_JOURNEY_COPY.friendComplete};
  node.textContent=copy[state.status];node.parentElement.dataset.complete=String(state.complete);
}
function refreshQualityReport() {
  const node=$('#sea-quality-report');if(!node)return;
  const report=world?.getQualityReport();if(!report){node.textContent='화면을 준비하고 있어요.';return;}
  const mode={auto:'자동',clear:'선명',save:'절전'}[report.mode];
  node.textContent=mode+' · '+(report.status==='paused'?'측정 일시정지':report.fps===null?'화면 움직임 측정 중':Math.round(report.fps)+' FPS · '+Math.round(report.sampleDurationMs/1000)+'초 측정')+(report.cadenceLimited?' · 브라우저 주기 제한 감지':'');
}
function moderationCopy() {
  const until=Number(moderationState.restrictedUntil||moderationState.lockedUntil);
  const ending=Number.isFinite(until)&&until>Date.now()?' '+new Date(until).toLocaleString('ko-KR',{month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'})+'까지 적용됩니다.':'';
  return (moderationState.restrictedUntil?'이 해변의 이용이 잠시 제한됐어요.':'이 해변은 새 입장을 잠시 제한하고 있어요.')+ending+' 저장한 배와 글은 유지됩니다. 제한이 끝나면 자동으로 다시 연결해요.';
}
function openGuestReport() {
  const player=players.get(selectedId)||selectedPlayerSnapshot;
  if(!player||player.id===me.id||player.id!==selectedId)return;
  guestReporter?.dispose();reportTarget={id:player.id,nickname:player.nickname};
  guestReporter=createGuestReporter({request:body=>api(roomPath('/reports'),{method:'POST',body}),onChange:()=>{if(panel==='report')renderPanel();}});
  guestReporter.begin(player.id);openPanel('report',player.id);
}
async function submitGuestReport() {if(!guestReporter||saving)return;const isCurrent=panelScope.capture();saving=true;try{await guestReporter.submit();}finally{if(isCurrent())saving=false;}}
function newBeach() { location.href='/sea?room='+crypto.randomUUID(); }
function refreshConnectionDetail() {
  const node=$('#sea-connection-detail');if(node)node.textContent=!moderationState.canJoin?moderationCopy():roomCapacity?.available===false&&!connected?'이 해변의 자리가 가득 찼어요. 잠시 뒤 다시 연결하거나 새 해변에서 시작해 보세요.':connected?'같은 해변에 연결되어 있어요. 친구와 인사를 주고받을 수 있어요.':root.dataset.connection==='connecting'?'해변에 연결하는 중이에요.':'연결이 끊겼어요. 자동으로 다시 연결하고 있어요.';
}
async function checkRoomCapacity(epoch) {
  try { const value=await api(roomPath('/connection'));if(epoch!==socketEpoch||destroyed)return;roomCapacity=value;refreshConnectionDetail();if(value.available===false&&!connected&&root.dataset.connection!=='full'){connectionState('full');tell('해변의 자리가 가득 찼어요. 장소와 설정에서 연결 상태를 확인해 주세요.');} } catch { /* The reconnect loop also handles unavailable status endpoints. */ }
}
async function createRecoveryBackup(trigger) {
  if(saving)return;saving=true;trigger.disabled=true;trigger.textContent='코드를 만드는 중…';
  const isCurrent=panelScope.capture();
  try {
    const value=await api(roomPath('/recovery'),{method:'POST',body:{action:'create'}});
    if(!isCurrent())return;
    const code=formatRecoveryBackup(value.code,roomId);
    if(!code||!Number.isFinite(value.expiresAt))throw Error('코드를 만들지 못했어요. 다시 시도해 주세요.');
    recoveryBackup={code,expiresAt:value.expiresAt};renderPanel();
  }
  catch(error){if(isCurrent())showInlineError(error.message);}finally{if(isCurrent())saving=false;if(trigger.isConnected){trigger.disabled=false;trigger.textContent='복구 코드 만들기';}}
}
async function copyRecoveryBackup() {
  if(!recoveryBackup||panel!=='recovery')return;
  const isCurrent=panelScope.capture();
  try{await navigator.clipboard.writeText(recoveryBackup.code);if(isCurrent())tell('복구 코드를 복사했어요. 안전한 곳에 보관해 주세요.');}catch{if(!isCurrent())return;const input=$('#sea-recovery-code');input?.focus();input?.select();showInlineError('코드를 길게 눌러 복사해 주세요.');}
}
async function redeemRecoveryBackup(trigger) {
  if(saving)return;const input=$('#sea-recovery-input');const backup=parseRecoveryBackup(input.value,roomId);
  if(!backup){input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby','sea-inline-error');showInlineError('osey-로 시작하는 복구 코드를 확인해 주세요.');return;}
  input.removeAttribute('aria-invalid');input.removeAttribute('aria-describedby');
  saving=true;trigger.disabled=true;trigger.textContent='내 기록을 확인하는 중…';
  const isCurrent=panelScope.capture();
  try{
    const restoredRoom=await restoreRecoveryBackup({request:api,backup});
    input.value='';recoveryBackup=null;
    try{localStorage.removeItem(profileKey);sessionStorage.setItem('osey.sea.recovered-room',restoredRoom);}catch{}
    ++socketEpoch;clearInterval(heartbeat);clearTimeout(reconnectTimer);socket?.close(1000,'record recovery');
    location.replace('/sea?room='+encodeURIComponent(restoredRoom));
  }
  catch(error){if(isCurrent())showInlineError(error.message);}finally{if(isCurrent())saving=false;if(trigger.isConnected){trigger.disabled=false;trigger.textContent='내 기록 가져오기';}}
}
const boatRepliesUi = createBoatRepliesUi({
  document,
  request: body => api(roomPath('/boats'), { method:'POST', body }),
  location,
  getRoomId: () => roomId,
  copy: text => navigator.clipboard.writeText(text),
  onInviteOpened: clearIncomingReplyHash,
  onRead: refreshReplyNotice,
});
function locationMatchesRoom() {
  return Boolean(roomId && new URLSearchParams(location.search).get('room') === roomId);
}
function clearIncomingReplyHash(token) {
  if (pendingReply === token) pendingReply = null;
  if (!token || !locationMatchesRoom() || getBoatReplyToken(location) !== token) return;
  const url = new URL(location.href);
  url.hash = '';
  history.replaceState(history.state, '', url);
}
function queueReplyFromFragment() {
  if (!locationMatchesRoom()) return;
  const token = getBoatReplyToken(location);
  pendingReply = panel === 'boat-reply-invite' && selectedId === token ? null : token;
  resumeIncomingExperienceSoon();
}
window.addEventListener('hashchange', queueReplyFromFragment);
function resumeIncomingExperienceSoon() {
  // A close handler may open another panel or start travel in the same event.
  if (pendingMeet || pendingReply || pendingSkipping || pendingSledChallenge) queueMicrotask(openIncomingExperience);
}
function openIncomingExperience() {
  if (!ready || !locationMatchesRoom() ||
      worldControlsLocked() || stargazing || document.hidden || destroyed) return;
  if (pendingMeet) {
    if (!connected || snapshotEpoch !== socketEpoch) return;
    dismissFirstStep();
    suppressDockGuidance();
    stopWalking();
    startTravel('meet', { type: 'meet-arrive', token: pendingMeet });
  } else if (pendingReply) {
    const token = pendingReply;
    pendingReply = null;
    dismissFirstStep(); openPanel('boat-reply-invite', token);
  } else if (pendingSledChallenge) {
    if (!connected || snapshotEpoch !== socketEpoch) return;
    const token = pendingSledChallenge;
    pendingSledChallenge = null;
    dismissFirstStep(); void openSledRecords(token);
  } else if (pendingSkipping) {
    if (!connected || snapshotEpoch !== socketEpoch) return;
    const token = pendingSkipping;
    pendingSkipping = null;
    const url = new URL(location.href); url.searchParams.delete('skip'); history.replaceState(history.state, '', url);
    dismissFirstStep(); openSkipping({challengeToken:token});
  }
}
function refreshEveningScene() {
  clearTimeout(eveningTimer);
  world?.setEveningDisplay({
    showcase:evening.schedule.active, preview:Boolean(eveningView?.occurrence), previewOccurrence:eveningView?.occurrence||evening.schedule.next,
  });
  const now=Date.now();
  const next=[evening.schedule.active?.endsAt,evening.schedule.next?.startsAt,evening.waitingUntil].filter(at=>at>now).sort((a,b)=>a-b)[0];
  if(next) eveningTimer=setTimeout(()=>{
    const schedule=eveningSchedule();
    applyEveningState({...evening,schedule,waitingUntil:evening.waitingUntil>Date.now()?evening.waitingUntil:null});
    if(eveningView&&!eveningView.occurrence&&!schedule.active)endEveningView();
  },Math.max(1,next-now+30));
}
function applyEveningState(value) {
  evening=value;
  refreshEveningScene();
  if(panel==='evening')renderPanel();
}
function endEveningView(restore = true) {
  if(!eveningView)return;
  const previous=eveningView.previous;
  eveningView=null;
  delete root.dataset.eveningView;
  $('#sea-evening-exit').hidden=true;
  if(restore)world?.setAtmosphere(previous);
  refreshEveningScene();
}
function frameEveningIfReady() {
  if(!eveningView||eveningView.framed||!isAtEveningLookout(world?.getPosition()))return;
  eveningView.framed=true;
  world.focusEveningLookout();
}
function showEveningView(occurrence = null) {
  if(!world)return;
  if(panel)closePanel();
  eveningView={previous:eveningView?.previous||atmosphere,occurrence,framed:false};
  root.dataset.eveningView='true';
  $('#sea-evening-exit').hidden=false;
  world.setAtmosphere('night');world.resetView();
  if(!world.routeToEveningLookout()){endEveningView();tell('전망대로 가는 길이 잠시 막혔어요.');return;}
  frameEveningIfReady();
  refreshEveningScene();
}
function openEvening() {
  eveningError='';
  openPanel('evening');
  if(panel==='evening')void updateEvening();
}
async function updateEvening(action) {
  if(eveningBusy)return;
  const owns=panelScope.capture(),revision=eveningRevision;
  eveningBusy=true;eveningError='';
  if(panel==='evening')renderPanel();
  try {
    const result=await api(roomPath('/evening'),action?{method:'POST',body:{action}}:undefined);
    if(destroyed)return;
    if(revision===eveningRevision && result.evening?.schedule)applyEveningState(result.evening);
    if(owns()&&action==='join')showEveningView();
    if(owns()&&action==='leave')endEveningView();
  } catch(error) {
    if(owns())eveningError=error.message;
  } finally {
    eveningBusy=false;
    if(!destroyed&&panel==='evening')renderPanel();
  }
}
function isCurrentMeetSpot(anchor) {
  const position = world?.getPosition();
  return anchor.roomId === roomId && anchor.guestId === me?.id && position && Math.hypot(anchor.x - position.x, anchor.z - position.z) <= .25;
}
function liveMeetInvite() {
  return meetInvite?.expiresAt > Date.now() && isCurrentMeetSpot(meetInvite.anchor) ? meetInvite : null;
}
function inviteUrl(invite = null) {
  const url = new URL('/sea', location.origin);
  url.searchParams.set('room', roomId);
  url.searchParams.set('hello', greeting);
  if (invite) url.searchParams.set('meet', invite.token);
  return url.href;
}
function clearMeetLink() {
  clearTimeout(meetExpiryTimer);
  meetInvite = null;
}
function resetMeetInvite() {
  clearTimeout(meetTimer);
  meetRequest = null;
  clearMeetLink();
}
function refreshMeetInvite(message) {
  const status = $('#sea-meet-status'), control = $('[data-action="create-meet"]'), input = $('#sea-invite-link');
  const copy = sheetFooter.querySelector('[data-action="copy-invite"]');
  const share = sheetFooter.querySelector('[data-action="native-share"]');
  if (!status || !control || !input || !copy || !share) return;
  const live = meetLinkSelected ? liveMeetInvite() : null;
  const pending = meetLinkSelected && Boolean(meetRequest);
  status.textContent = (meetLinkSelected && message) || (pending ? '서 있는 자리의 링크를 만드는 중이에요.' : live ? '친구가 이 자리 가까이로 와요. 자리 링크는 15분 동안 열려요.' : '지금 서 있는 자리로 바로 부를 수 있어요.');
  control.textContent = live ? '자리 링크 새로 만들기' : '이 자리 링크 만들기';
  control.disabled = !connected || pending;
  input.disabled = pending;
  input.value = pending ? '' : inviteUrl(live);
  input.setAttribute('aria-label', live ? '자리 초대 링크' : '친구 초대 링크');
  copy.disabled = share.disabled = pending;
  copy.textContent = live ? '자리 링크 복사' : '링크 복사';
  copy.setAttribute('aria-label', live ? '자리 링크 복사' : '초대 링크 복사');
  share.textContent = live ? '자리 초대장 보내기' : '초대장 보내기';
  share.setAttribute('aria-label', live ? '친구에게 자리 초대장 보내기' : '친구에게 초대장 보내기');
}
function finishMeetRequest(message) {
  clearTimeout(meetTimer);
  meetRequest = null;
  refreshMeetInvite(message);
  photoBooth?.refreshInvite();
}
function createMeetInvite({ reuse = false, forPhoto = false } = {}) {
  if ((panel !== 'invite' && !(forPhoto && photoOpen())) || !connected || socket?.readyState !== WebSocket.OPEN) return;
  const alreadySelected = meetLinkSelected;
  meetLinkSelected = true;
  // Reopening the sheet for the same spot can share the existing link without spending another creation slot.
  if (meetRequest || ((reuse || !alreadySelected) && liveMeetInvite())) { refreshMeetInvite(); return; }
  const pose = world?.getPose();
  if (!pose) return;
  const id = crypto.randomUUID();
  meetRequest = { id, anchor: { roomId, guestId: me.id, x: pose.x, z: pose.z } };
  refreshMeetInvite();
  try {
    sendPose(pose, true);
    socket.send(JSON.stringify({ type: 'meet-create', requestId: id }));
    meetTimer = setTimeout(() => finishMeetRequest('링크를 만들지 못했어요. 다시 눌러 주세요.'), 4500);
  } catch { finishMeetRequest('해변에 다시 연결한 뒤 링크를 만들 수 있어요.'); }
}
function receiveMeetReply(value) {
  if (value.requestId && value.requestId === meetRequest?.id) {
    if (value.type === 'meet-created' && isMeetInviteToken(value.token) && Number.isFinite(value.expiresAt) && value.expiresAt > Date.now()) {
      clearMeetLink();
      const invite = { token: value.token, expiresAt: value.expiresAt, anchor: meetRequest.anchor };
      meetInvite = invite;
      finishMeetRequest();
      meetExpiryTimer = setTimeout(() => {
        if (meetInvite !== invite) return;
        clearMeetLink();
        refreshMeetInvite(!meetRequest && isCurrentMeetSpot(invite.anchor) ? '자리 링크가 만료됐어요. 새 링크를 만들 수 있어요.' : undefined);
        photoBooth?.refreshInvite();
      }, Math.max(0, value.expiresAt - Date.now()));
    } else finishMeetRequest('자리 링크를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.');
  } else if (value.type === 'meet-error' && !value.requestId && travelRequest?.zone === 'meet') {
    finishTravelRequest();
    clearPendingMeet();
    if (value.reason !== 'used') tell('자리 링크를 사용할 수 없어요. 같은 해변에서 만날 수 있어요.');
  }
}
function refreshVerification() {
  const progress = $('#sea-block-progress'), count = blockVerification?.results.length || 0;
  const text = count === 2 ? '두 노드 검증 완료' : count + ' / 2 노드';
  if (progress.textContent !== text) progress.textContent = text;
  progress.dataset.complete = String(count === 2);
  changeInteraction();
  if (panel === 'verification') renderPanel();
}
function stopVerifyingBlock() {
  clearTimeout(verifyTimer);
  verifyingNode = null;
}
function receiveVerification(event) {
  const state = readBlockVerification(event);
  if (!state) return;
  const active = state.endsAt > Date.now();
  clearTimeout(verificationExpiry);
  blockVerification = active ? state : null;
  if (state.results.some(result => result.playerId === me?.id)) stopVerifyingBlock();
  world?.setBlockVerification(blockVerification?.results || []);
  refreshVerification();
  if (active) {
    verificationExpiry = setTimeout(() => {
      if (blockVerification !== state) return;
      blockVerification = null;
      world?.setBlockVerification([]);
      refreshVerification();
    }, state.endsAt - Date.now());
  }
}
function reportVerification(message) {
  if (panel === 'verification') showInlineError(message);
  else tell(message);
}
function verifyBlock(nodeId) {
  const node = blockVerificationNode(nodeId);
  if (!node || verifyingNode) return;
  if (!connected || socket?.readyState !== WebSocket.OPEN) { reportVerification('해변과 다시 연결된 뒤 검증할 수 있어요.'); return; }
  const results = blockVerification?.results || [];
  if (results.some(result => result.playerId === me?.id || result.nodeId === nodeId)) {
    if (!panel) openPanel('verification');
    return;
  }
  if (world.getPose()?.moving || !['idle', 'emote'].includes(avatarAction)) {
    reportVerification('노드 가까이에서 멈춘 뒤 다시 눌러 주세요.');
    return;
  }
  stopWalking();
  sendPose(world.getPose(), true);
  verifyingNode = nodeId;
  socket.send(JSON.stringify({ type: 'block-verify', nodeId }));
  verifyTimer = setTimeout(() => {
    stopVerifyingBlock();
    refreshVerification();
    reportVerification('결과를 받지 못했어요. 다시 눌러 주세요.');
  }, 4500);
  refreshVerification();
}
async function readBoat(id) {
  if(exitOpen()||skippingOpen()||root.dataset.photo==='true'||stargazing)return;
  const publicBoat = publicBoats.get(id); if (!isMine(publicBoat || {})) { tell('다른 여행자의 배예요. 글을 읽으려면 배 주인이 보낸 답장 링크가 필요해요.'); return; }
  openPanel('boat', id);
  const isCurrent=panelScope.capture();
  try { const result = await api(roomPath('/boats/' + encodeURIComponent(id))); if(!publicBoats.has(id))return;ownRecords.set(id, result.boat); if (isCurrent()) renderPanel(); }
  catch (error) { if (isCurrent()) showInlineError(error.message); }
}
function go(destination, { useMiningGlow = false, openSledChoices = false, rematchStartedAt, joinSled = false, sledChallengeToken, openPhoto = false } = {}) {
  dismissFirstStep();
  if (!ready || !world || panel || exitOpen() || skippingOpen() || root.dataset.photo==='true' || sledLocked() || document.hidden || destroyed || travelRequest) return;
  if(!connected||socket?.readyState!==WebSocket.OPEN){tell('해변과 다시 연결된 뒤 이동해 주세요.');return;}
  dismissReturnSummary();
  suppressDockGuidance(); mining.cancel(); stopWalking(); requestRunning(mobileRunning);
  if (destination === 'dock') dockGuidance.request({ useMiningGlow });
  startTravel(destination, { type: 'travel', zone: destination }, { useMiningGlow, openSledChoices, rematchStartedAt, joinSled, sledChallengeToken, openPhoto });
}
function chooseMapDestination(destination) {
  if (panel !== 'map') return;
  closePanel(false);
  if (destination === 'evening') {
    if (!world.routeToEveningLookout()) tell('전망대로 가는 길이 잠시 막혔어요.');
  } else if (destination === 'skipping') openSkipping();
  else go(destination);
}
const sledHint = paragraph('', 'sea-sled-hint');
const sledArrows = el('div', 'sea-sled-arrows');
sledArrows.setAttribute('role', 'group');
sledArrows.setAttribute('aria-label', '썰매 조작');
const sledSteeringButtons = [[-1, '←', '왼쪽으로 기울이기'], [1, '→', '오른쪽으로 기울이기']].map(([direction, arrow, label]) => {
  const control = button('sled-steer', arrow, 'sea-sled-steer');
  control.dataset.steer = String(direction);
  control.setAttribute('aria-label', label);
  control.setAttribute('aria-keyshortcuts', direction === -1 ? 'ArrowLeft A' : 'ArrowRight D');
  return control;
});
sledArrows.append(sledSteeringButtons[0], sledHint, sledSteeringButtons[1]);
const sledWatchButton = button('sled-watch', '썰매 보기', 'sea-sled-watch');
const sledJoinButton = button('sled-find', '썰매 경주에 합류', 'sea-sled-watch');
const sledWaiting = el('div', 'sea-sled-waiting');
const sledWaitingActions = el('div', 'sea-sled-waiting-actions');
sledWaitingActions.append(button('sled-invite', '친구 초대', 'sea-sled-watch'), button('sled-cancel', '대기 취소', 'sea-sled-watch'));
sledWaiting.append(paragraph('친구가 참가하면 함께 출발해요.', 'sea-sled-waiting-text'), sledWaitingActions);
sledHud.append(sledArrows, sledWaiting, sledJoinButton, sledWatchButton);
const sledClock = el('div', 'sea-sled-clock');
sledClock.setAttribute('aria-hidden', 'true');
sledClock.hidden = true;
chrome.append(sledClock);
let sledLocalTime = null;
const sledPrediction = createSledPrediction({
  controlId: THREE.MathUtils.generateUUID(),
  onRace: (race, elapsedMs, provisional, reconcile) => world?.applySledRace(race, elapsedMs, provisional, reconcile),
});
const sledSteering = bindSledSteering({ target: window, buttons: sledSteeringButtons, onSteer(direction) {
  if (!ownSled() || socket?.readyState !== WebSocket.OPEN) return;
  const packet = sledPrediction.steer(direction);
  if (packet) socket.send(JSON.stringify(packet));
} });

function sledWatchTarget() {
  return sledRace?.riders.find(rider => rider.playerId !== me?.id && !socialVisibility.isHidden(rider.playerId));
}
function canJoinSledLobby() {
  return Boolean(sledLobby?.waitingId && !waitingForSled() && (!sledLobby.invitedId || sledLobby.invitedId === me?.id) && !socialVisibility.isHidden(sledLobby.waitingId));
}
function updateSledHud() {
  const riding = ownSled(), waiting = waitingForSled();
  const watchable = !riding && !waiting && Boolean(sledWatchTarget());
  const joinable = canJoinSledLobby() && getInteraction().type !== 'sled';
  sledHud.hidden = !riding && !waiting && !watchable && !joinable;
  sledArrows.hidden = !riding;
  sledWaiting.hidden = !waiting;
  sledWatchButton.hidden = !watchable;
  sledJoinButton.hidden = !joinable;
  sledWatchButton.textContent = sledWatching ? '내 시점으로' : '썰매 보기';
  const rematch = Boolean(sledLobby?.invitedId);
  sledJoinButton.textContent = rematch ? '재대결 참가' : '썰매 경주에 합류';
  sledWaiting.querySelector('.sea-sled-waiting-text').textContent = rematch ? '이전 상대가 재대결에 참가하면 출발해요.' : '친구가 참가하면 함께 출발해요.';
  sledWaiting.querySelector('[data-action="sled-invite"]').hidden = rematch;
  sledClock.hidden = !riding;
  root.toggleAttribute('data-sled-riding', riding);
  root.toggleAttribute('data-sled-waiting', waiting);
  root.toggleAttribute('data-sled-watching', sledWatching);
  sledSteering.setEnabled(riding && sledLocalTime === null);
  if (riding) sledHint.textContent = compactHud.matches || !finePointer.matches ? '좌우 버튼을 길게 눌러 조향' : '← → 또는 A·D로 조향';
}
function applySledUi(wasLocked) {
  updateSledHud();
  if (wasLocked !== sledLocked()) world?.setControlsLocked(worldControlsLocked());
  changeInteraction();
  if (wasLocked && !sledLocked()) resumeIncomingExperienceSoon();
}
function clearSledRequest() {
  const wasLocked = sledLocked();
  clearTimeout(sledRequestTimer);
  sledRequest = null;
  applySledUi(wasLocked);
}
function clearSledExperience() {
  sledPrediction.clear();
  const wasLocked = sledLocked();
  if (!wasLocked && !sledRace && !sledLobby) return;
  clearTimeout(sledRequestTimer);
  clearTimeout(sledExpiryTimer);
  clearInterval(sledClockTimer);
  sledRequest = null;
  sledLobby = null;
  sledLocalTime = null;
  sledWatching = false;
  if (sledRace) world?.clearSledRace(sledRace.startedAt);
  sledRace = null;
  applySledUi(wasLocked);
}
function receiveSledLobby(value, serverNow) {
  const wasLocked = sledLocked(), wasWaiting = waitingForSled();
  const expiry = Number.isFinite(serverNow) ? value?.expiresAt - serverNow : value?.expiresAt - Date.now();
  clearTimeout(sledExpiryTimer);
  sledLobby = !sledRace && typeof value?.waitingId === 'string' && expiry > 0 ? value : null;
  if (waitingForSled()) {
    clearTimeout(sledRequestTimer);
    sledRequest = null;
  }
  applySledUi(wasLocked);
  if (sledLobby) {
    if (!wasWaiting && waitingForSled()) sledWaiting.querySelector('button:not([hidden])').focus({ preventScroll: true });
    const lobby = sledLobby;
    sledExpiryTimer = setTimeout(() => {
      if (sledLobby !== lobby) return;
      receiveSledLobby(null);
      if (lobby.waitingId === me?.id) tell('경주 대기가 끝났어요. 다시 참가할 수 있어요.');
    }, expiry);
  } else if (wasWaiting && !sledLocked()) {
    $('#sea-world').focus({ preventScroll: true });
  }
}
function openSledEntry() {
  if (canJoinSledLobby()) requestSled('ready');
  else openPanel('sled');
}
function requestSled(mode, startedAt) {
  if (!ready || worldControlsLocked() || stargazing || document.hidden || destroyed) return;
  if (!connected || socket?.readyState !== WebSocket.OPEN) { tell('해변과 다시 연결된 뒤 썰매를 탈 수 있어요.'); return; }
  if (sledRace) { tell('썰매를 타는 중인 여행자가 있어요. 잠시 뒤 다시 눌러 주세요.'); return; }
  if (!['idle', 'emote'].includes(avatarAction)) { tell('지금 동작을 마친 뒤 썰매를 탈 수 있어요.'); return; }
  dismissFirstStep(); endEveningView(); suppressDockGuidance(); stopWalking();
  sledRequest = mode;
  world.setControlsLocked(true);
  sendPose(world.getPose(), true);
  changeInteraction();
  const packet = mode === 'challenge' ? { type: 'sled-challenge', token: startedAt }
    : mode === 'rematch' ? { type: 'sled-rematch', startedAt }
    : { type: mode === 'ready' ? 'sled-ready' : 'sled-start' };
  socket.send(JSON.stringify(packet));
  sledRequestTimer = setTimeout(() => {
    if (sledRequest !== 'solo' && socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'sled-unready' }));
    clearSledRequest();
    tell('썰매를 준비하지 못했어요. 다시 눌러 주세요.');
  }, 3500);
}
function cancelSledWaiting() {
  if (!waitingForSled()) return;
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'sled-unready' }));
  receiveSledLobby(null);
}
function updateSledClock() {
  const rideMs = performance.now() - sledClockStart - SLED_RACE.goMs;
  const text = sledLocalTime !== null ? '도착 · ' + formatSledTime(sledLocalTime)
    : rideMs < 0 ? String(Math.max(1, Math.ceil(-rideMs / 1000)))
    : rideMs < 440 ? '출발!' : formatSledTime(rideMs);
  if (text === '출발!' && sledClock.textContent !== text) announce('출발!');
  sledClock.textContent = text;
}
function receiveSledRace(race, serverNow, steerAck) {
  if (!race || !Number.isFinite(race.startedAt) || !['race', 'solo'].includes(race.mode) || !Array.isArray(race.riders) || !race.riders.length) return;
  const elapsedMs = Math.max(0, (Number.isFinite(serverNow) ? serverNow : Date.now()) - race.startedAt);
  if (elapsedMs >= SLED_RACE.maxMs || race.startedAt <= sledLastResultAt || (sledRace && sledRace.startedAt > race.startedAt)) return;
  const isNew = race.startedAt !== sledRace?.startedAt;
  if (!isNew) {
    sledRace = race;
    sledPrediction.receive(race, elapsedMs, me?.id, steerAck);
    return;
  }
  if (sledRace) clearSledExperience();
  const wasLocked = sledLocked();
  clearTimeout(sledRequestTimer);
  clearTimeout(sledExpiryTimer);
  sledRequest = null;
  sledLobby = null;
  sledRace = race;
  sledLocalTime = null;
  sledClockStart = performance.now() - elapsedMs;
  if (ownSled()) {
    sledLastStartedAt = race.startedAt;
    if (panel) closePanel(false, false);
    stopWalking();
    closeChatMenu(); closeCameraMenu(); emoteMenu?.close();
    updateSledClock();
    sledClockTimer = setInterval(updateSledClock, 70);
    announce('출발을 준비하세요.');
  }
  sledExpiryTimer = setTimeout(() => {
    const wasRiding = ownSled();
    clearSledExperience();
    if (wasRiding && connected) connect();
  }, SLED_RACE.maxMs - elapsedMs + 1400);
  sledPrediction.receive(race, elapsedMs, me?.id, steerAck);
  applySledUi(wasLocked);
  if (ownSled()) sledSteeringButtons[0].focus({ preventScroll: true });
}
function formatSledTime(value, digits = 2) {
  return Number.isFinite(value) ? (value / 1000).toFixed(digits) + '초' : '미완주';
}
function renderSledResult() {
  if (!sledResult) return;
  const list = el('ol', 'sea-sled-results');
  let previousTime, place = 1;
  for (const [index, result] of sledResult.results.entries()) {
    const timed = Number.isFinite(result.timeMs), shownTime = formatSledTime(result.timeMs, 3);
    if (result.timeMs !== previousTime) place = index + 1;
    previousTime = result.timeMs;
    const row = el('li', 'sea-sled-result-row');
    const local = result.playerId === me?.id;
    row.dataset.self = String(local);
    const label = local ? '나' : socialVisibility.present(result.player).nickname;
    row.append(el('span', 'sea-sled-place', timed ? place + '위' : '–'), el('span', 'sea-sled-name', label), el('strong', 'sea-sled-time', shownTime));
    list.append(row);
  }
  sheetBody.append(list);
  const own = sledResult.results.find(result => result.playerId === me?.id);
  if (own?.isPersonalBest) sheetBody.append(paragraph('내 최고 기록을 새로 세웠어요.', 'sea-sled-record-notice'));
  if (sledResult.ghost && Number.isFinite(sledResult.ghost.deltaMs)) {
    const delta = sledResult.ghost.deltaMs;
    sheetBody.append(paragraph('도전 기록 ' + formatSledRecordTime(sledResult.ghost.timeMs), 'sea-note'));
    sheetBody.append(paragraph(delta === 0 ? '도전한 기록과 같은 기록이에요.'
      : '도전한 기록보다 ' + formatSledRecordTime(Math.abs(delta)) + (delta < 0 ? ' 빨랐어요.' : ' 늦었어요.'), 'sea-sled-record-comparison'));
  }
  sheetBody.append(button('sled-records', '내 최고 기록·도전 링크', 'sea-menu-help'));
  sheetBody.append(button('sled-inbox', sledInboxLabel(), 'sea-menu-help'));

  const opponent = sledResult.results.find(result => result.playerId !== me?.id);
  if (opponent && !socialVisibility.isHidden(opponent.playerId)) {
    const rematch = button('sled-rematch', '같은 친구와 재대결');
    rematch.disabled = !connected;
    sheetFooter.append(rematch);
  }
  sheetFooter.append(button('sled-again', '출발 지점으로'), button('close', '해변 계속 걷기', 'sea-secondary'));
  sheetFooter.hidden = false;
}
function finishSledRace(value) {
  if (!Number.isFinite(value.startedAt) || value.startedAt <= sledLastResultAt || !Array.isArray(value.results)) return;
  if (sledRace && sledRace.startedAt !== value.startedAt) return;
  const results = value.results.filter(result => result.player && result.playerId === result.player.id);
  if (!results.length) return;
  sledLastResultAt = value.startedAt;
  const ownResult = results.find(result => result.playerId === me?.id);
  const restoreFocus = sledHud.contains(document.activeElement);
  for (const result of results) players.set(result.playerId, result === ownResult ? { ...result.player, nickname: me.nickname, gender: me.gender, color: me.color, badge: me.badge } : result.player);
  clearSledExperience();
  if (ownResult) world?.setPose(ownResult.player);
  syncPlayers();
  for (const result of results) if (result !== ownResult) world?.snapPlayer?.(result.player);
  if (restoreFocus || ownResult) $('#sea-world').focus({ preventScroll: true });
  if (ownResult) {
    sledResult = { results, startedAt: value.startedAt, ghost: value.ghost };
    openPanel('sled-result');
  }
}
function interact(preferredBeachId) {
  if (!ready || panel || exitOpen() || sledLocked() || document.hidden || destroyed || travelRequest) return;
  if(stargazing){world.setStargazing(false);return;}
  if(BEACH_LIFE_COPY[preferredBeachId]){suppressDockGuidance();world.interactBeachLife(preferredBeachId);return;}
  const context = getInteraction();
  if (context.type === 'sled') { openSledEntry(); return; }
  if (context.type === 'skipping'){openSkipping();return;}
  if (context.type === 'evening'){openEvening();return;}
  if (context.type === 'walk-mining') return;
  if (context.type === 'stand') { if (context.phase !== 'leaving') world.standUp(); return; }
  if (context.type === 'player') { showPlayer(context.player?.id); return; }
  if (context.type === 'mining-info') { showMiningInfo(context.id); return; }
  if (context.type === 'block-verify') { verifyBlock(context.id); return; }
  if(context.type==='beach-life'){suppressDockGuidance();world.interactBeachLife(context.id);return;}
  if (context.type === 'mining') { const state = mining.getState(); if (['starting', 'active', 'finishing'].includes(state.status)) mining.cancel(); else requestMining(); return; }
  if (context.type === 'bench') { suppressDockGuidance(); stopWalking(); world.sitOnBench(context.benchId); return; }
  if (context.type === 'dock') openCompose(); else go('dock');
}
async function saveProfile(trigger) {
  if (saving) return; const name = $('#sea-name-input').value.trim();
  if (!name || [...name].length > 16) { showProfileNameError(errorCopy.invalid_nickname); return; }
  saving = true; trigger.disabled = true; trigger.textContent = '내 모습을 저장하는 중…';
  const isCurrent=panelScope.capture();
  const miningRevision = mining.getRevision();
  try {
    const result = await api('/api/sea/session', { method: 'POST', body: { roomId, nickname: name, gender: profileDraft.gender, color: profileDraft.color, badge: profileDraft.badge } });
    me = result.me; mining.sync(result.mining, miningRevision); saveProfilePreference(); $('#sea-self-name').textContent = me.nickname; world.setLocalAvatar({ ...me, color: palette[me.color].hex });
    if(isCurrent()){closePanel();const arrival = arrivalGuidance?.take({ profileReady: true });tell(arrival?.message || '이 모습으로 같은 해변을 걸을 수 있어요.');}connect();
  } catch (error) { if(isCurrent()){if (error.code === 'invalid_nickname') showProfileNameError(error.message); else showInlineError(error.message);} }
  finally { if(isCurrent())saving = false; if (trigger.isConnected) { trigger.disabled = false; trigger.textContent = '이 모습으로 해변 걷기'; } }
}
function showProfileNameError(message) {
  const input = $('#sea-name-input'), error = $('#sea-name-error');
  if (panel !== 'profile' || !input || !error) return;
  input.setAttribute('aria-invalid', 'true'); error.textContent = message; error.hidden = false;
  input.focus({ preventScroll: true }); $('#sea-name-group').scrollIntoView({ block: 'nearest', behavior: 'auto' });
}
async function launch(trigger) {
  if (saving) return; if (!connected) { showInlineError('해변과 다시 연결된 뒤 저장할 수 있어요. 적은 내용은 그대로 두었습니다.'); return; }
  const text = $('#sea-letter-input').value;
  const glowFields = miningBoatFields(mining.getState().available, $('#sea-mining-glow')?.checked === true);
  if ([...text].length > 80) { showInlineError(errorCopy.invalid_text); return; }
  // Retry an uncertain save with its original choices even if a reconnect
  // already refreshed the available glow after the server used it.
  if (!pendingBoatLaunch || pendingBoatLaunch.text !== text || pendingBoatLaunch.color !== paperColor) {
    pendingBoatLaunch = { launchId: crypto.randomUUID(), text, color: paperColor, ...glowFields };
  }
  const submission = pendingBoatLaunch;
  saving = true; trigger.disabled = true; trigger.textContent = '내 배를 저장하는 중…';
  const isCurrent=panelScope.capture();
  const miningRevision = mining.getRevision();
  try {
    const result = await api(roomPath('/boats'), { method: 'POST', body: submission });
    mining.sync(result.mining, miningRevision);
    ownRecords.set(result.boat.id, result.boat);
    upsertBoat(result.boat, true);
    if (pendingBoatLaunch === submission) pendingBoatLaunch = null;
    if (isCurrent()) {
      closePanel(true, false);
      composeDraft = { text: '', useMiningGlow: false };
      harborAudio.play('launch');
      tell('배와 글을 저장했어요. ‘내 종이배’에서 다시 찾아볼 수 있어요.');
    }
  } catch (error) {
    if (pendingBoatLaunch === submission && error instanceof ApiError && error.status >= 400 && error.status < 500) pendingBoatLaunch = null;
    if (isCurrent()) showInlineError(error.message);
  }
  finally { if(isCurrent())saving = false; changeInteraction(); if (trigger.isConnected) { trigger.disabled = false; trigger.textContent = '종이배 저장하고 띄우기'; } }
}
async function deleteCurrent(trigger) {
  if (saving) return; saving = true; trigger.disabled = true;
  const isCurrent=panelScope.capture(),id=selectedId;
  try { await api(roomPath('/boats/' + encodeURIComponent(id)), { method: 'DELETE' }); const present=isCurrent();removeBoat(id);if(present){if(panel!=='fleet')openPanel('fleet');tell('내 배와 글을 지웠어요.');} }
  catch (error) { if(isCurrent())showInlineError(error.message); }
  finally { if(isCurrent())saving = false; if (trigger.isConnected) trigger.disabled = false; }
}
function shareableInviteUrl() {
  if (panel !== 'invite') return null;
  if (!meetLinkSelected) return inviteUrl();
  if (meetRequest) return null;
  const invite = liveMeetInvite();
  if (meetInvite && !invite) {
    const expired = meetInvite.expiresAt <= Date.now();
    clearMeetLink();
    refreshMeetInvite(expired ? '자리 링크가 만료됐어요. 새 링크를 만들 수 있어요.' : undefined);
    return null;
  }
  return inviteUrl(invite);
}
async function copyInvite(expectedUrl) {
  const url = shareableInviteUrl();
  if (!url || (expectedUrl && expectedUrl !== url)) return;
  const isCurrent = panelScope.capture();
  try {
    await navigator.clipboard.writeText(url);
    if (isCurrent()) { harborAudio.play('success'); tell('초대 링크를 복사했어요. 친구에게 보내 주세요.'); }
  } catch {
    if (!isCurrent() || shareableInviteUrl() !== url) return;
    const input = $('#sea-invite-link');
    input.focus(); input.select();
    showInlineError('선택된 초대 주소를 길게 눌러 복사해 주세요.');
  }
}
root.addEventListener('click', async event => {
  const pressed = event.target.closest('button');
  if (pressed?.disabled) return;
  const returnAction = pressed?.dataset.returnAction;
  if (returnAction) { openReturnSummaryAction(returnAction); return; }
  if (pressed?.dataset.action === 'return-summary-dismiss') { dismissReturnSummary(); $('#sea-world').focus({ preventScroll: true }); return; }
  if (pressed && !pressed.closest('#sea-return-summary')) dismissReturnSummary();
  if (pressed && !pressed.dataset.dir && !pressed.dataset.boat && !['sound', 'close', 'help', 'profile', 'fleet', 'invite', 'jump', 'context', 'launch', 'copy-invite', 'native-share', 'go-dock', 'locate'].includes(pressed.dataset.action)) harborAudio.play('button');
  const scenery = event.target.closest('button[data-atmosphere]');
  if (scenery) { if (ready && (!panel || panel === 'explore')) { endEveningView(false); world.setAtmosphere(scenery.dataset.atmosphere); changeAtmosphere(scenery.dataset.atmosphere); announce(atmospheres[atmosphere] + ' 바다로 바꿨어요.'); } return; }
  const exhibit=event.target.closest('button[data-exhibit]');
  if(exhibit){openPanel('mining-info',exhibit.dataset.exhibit);return;}
  const row = event.target.closest('[data-boat]'); if (row) { await readBoat(row.dataset.boat); return; }
  const destination = event.target.closest('[data-go]'); if (destination) { const id = destination.dataset.go; if (panel === 'explore' || panel === 'places') closePanel(); go(id); return; }
  const view=event.target.closest('[data-view]');if(view){if(ready&&!panel){const cameraOpen=!cameraPopover.hidden;if(cameraOpen)world.setControlsLocked(false);try{world.adjustCamera(view.dataset.view);}finally{if(cameraOpen&&!cameraPopover.hidden)world.setControlsLocked(true,{preserveEmote:true});}}return;}
  const emoteOption = event.target.closest('[data-emote]'); if (emoteOption) { const id = emoteOption.dataset.emote; if (panel === 'social') closePanel(false); chooseEmote(id); return; }
  const phraseOption = event.target.closest('[data-quick-phrase]'); if (phraseOption) { const id = phraseOption.dataset.quickPhrase; if (panel === 'social') closePanel(false); sendQuickPhrase(id); return; }
  const trigger = event.target.closest('[data-action]'); if (!trigger) return;
  const action = trigger.dataset.action;
  if (action === 'map') { openPanel('map'); return; }
  if (action === 'photo') {
    if (panel) closePanel(false);
    closeCameraMenu();
    go('shore', { openPhoto: true });
    return;
  }
  if (action === 'sled-inbox') { openSledInbox(); return; }
  if (action === 'wardrobe') { openPanel('wardrobe'); if (panel === 'wardrobe') void loadWardrobe(); return; }
  if (action === 'wardrobe-retry') { void loadWardrobe(); return; }
  if (action === 'sled-records') { void openSledRecords(); return; }
  if (action === 'sled-link-copy' || action === 'sled-link-share') { await shareSledChallenge(action === 'sled-link-share'); return; }
  if (action === 'sled-find') { go('sled', { joinSled: true }); return; }
  if (action === 'sled-cancel') { cancelSledWaiting(); return; }
  if (action === 'sled-invite') { openPanel('invite', 'meet'); createMeetInvite({ reuse: true }); return; }
  if (action === 'sled-ready' || action === 'sled-solo') {
    closePanel(false);
    requestSled(action === 'sled-ready' ? 'ready' : 'solo');
    return;
  }
  if (action === 'sled-again') { closePanel(false); go('sled', { openSledChoices: true }); return; }
  if (action === 'sled-rematch') {
    if (!sledResult) return;
    const startedAt = sledResult.startedAt;
    closePanel(false);
    go('sled', { rematchStartedAt: startedAt });
    return;
  }
  if (action === 'sled-watch') {
    const target = sledWatchTarget();
    if (!target || sledLocked()) return;
    if (sledWatching) {
      world?.stopWatchingSledRide();
      sledWatching = false;
    } else {
      sledWatching = Boolean(world?.watchSledRide(target.playerId));
      if (sledWatching) dismissFirstStep();
    }
    updateSledHud();
    return;
  }
  if (action === 'return-home-beach') { returnToHomeBeach(); return; }
  if (action === 'evening') { openEvening(); return; }
  if (action === 'evening-route') { closePanel(); if(!world.routeToEveningLookout()) tell('전망대로 가는 길이 잠시 막혔어요.'); return; }
  if (action === 'evening-preview' || action === 'evening-view') { showEveningView(action === 'evening-preview' ? evening.schedule.next : null); return; }
  if (action === 'evening-join' || action === 'evening-leave') { await updateEvening(action === 'evening-join' ? 'join' : 'leave'); return; }
  if (action === 'evening-open-memory') { openPanel('evening',trigger.dataset.eveningMemory); return; }
  if (action === 'evening-back') { openPanel('evening'); return; }
  if (action === 'evening-replay') {
    const memory=evening.memories.find(item=>item.id===trigger.dataset.eveningMemory);
    if(memory)showEveningView({...evening.schedule.next,variant:memory.variant});
    return;
  }
  if (action === 'evening-view-exit') { endEveningView(); return; }
  if (action === 'boat-replies') { openPanel('boat-replies'); return; }
  if (action === 'first-step-dismiss') { dismissFirstStep(); return; }
  if (['explore','places','social','verification','mining-rewards'].includes(action)) { openPanel(action); return; }
  if (action === 'walk-block-node') {
    closePanel();
    if (!world?.routeToBlockNode(trigger.dataset.node)) tell('노드로 가는 길이 잠시 막혔어요.');
    return;
  }
  if (action === 'verify-block') { verifyBlock(trigger.dataset.node); return; }
  if (action === 'invite-meet') { openPanel('invite', 'meet'); createMeetInvite({ reuse: true }); return; }
  if (action === 'create-meet') { createMeetInvite(); return; }
  if (action === 'back-to-entrance') { location.reload(); return; }
  if (action === 'confirm-site') { exitGuard.open(brandLink); return; }
  if (action === 'museum') { openPanel('mining-info'); return; }
  if (['quality', 'recovery', 'connection'].includes(action)) { openPanel(action); return; }
  if (action === 'reconnect') { connect(); renderPanel(); return; }
  if (action === 'new-beach') { newBeach(); return; }
  if (action === 'report-player') { openGuestReport(); return; }
  if (action === 'submit-report') { await submitGuestReport(); return; }
  if (action === 'toggle-player-hidden') { if (selectedId !== me.id && socialVisibility.toggle(selectedId)) { saveSocialVisibility(); world?.clearQuickChat?.(selectedId); $('#sea-chat-aria').textContent=''; syncPlayers(); updateSledHud(); renderPanel(); } return; }
  if (action === 'recovery-create') { await createRecoveryBackup(trigger); return; }
  if (action === 'recovery-copy') { await copyRecoveryBackup(); return; }
  if (action === 'recovery-redeem') { await redeemRecoveryBackup(trigger); return; }
  if (action === 'stop-emote') { closePanel(false); cancelEmote(); return; }
  if (action === 'sound') { await toggleSound(); return; }
  if(action==='skipping'){openSkipping();return;}
  if(action==='mining-skip'){openSkipping({mode:'coin'});return;}
  if(action==='mining-again'){requestMining();return;}
  if (action === 'mining-cancel') { mining.cancel(); announce('채굴을 멈췄어요.'); return; }
  if (action === 'mining-dock') {
    if (!mining.getState().available) { tell(errorCopy.mining_reward_unavailable); return; }
    if (panel) closePanel(false); go('dock', { useMiningGlow: true }); return;
  }
  if (action === 'mining-overview') {
    if (panel) closePanel(false);
    closeCameraMenu();
    if (root.dataset.miningOverview === 'true') world?.resetView();
    else world?.focusMining();
    if (trigger.id !== 'sea-mine-overview') $('#sea-world').focus({ preventScroll: true });
    return;
  }
  if(action==='stargaze'){if (panel === 'explore') closePanel(false);toggleStargazing();return;}
  if(action==='camera-menu'){if(panel==='explore')closePanel(false);if(!ready||panel)return;if(!cameraPopover.hidden){closeCameraMenu();return;}stopWalking();closeChatMenu();emoteMenu.close();cameraPopover.hidden=false;cameraMenuButton.setAttribute('aria-expanded','true');world.setControlsLocked(true,{preserveEmote:true});cameraPopover.querySelector('button[data-view]').focus({preventScroll:true});return;}
  if(action==='camera-close'){closeCameraMenu();focusHudControl(cameraMenuButton);return;}
  if (action === 'close') { if (!saving) dismissPanel(); return; }
  if (action === 'context') { interact(trigger.dataset.beachId); return; }
  if (action === 'jump') { jump(); return; }
  if (action === 'emote-menu') { toggleEmoteMenu(); return; }
  if (action === 'emote-close') { emoteMenu.close(true); return; }
  if (action === 'chat-menu') { if (!closeChatMenu(true)) openChatMenu(); return; }
  if (action === 'chat-close') { closeChatMenu(true); return; }
  if (action === 'greet-player') { closePanel(false); if (compactHud.matches) openPanel('social'); else openChatMenu(); return; }
  if (action === 'run') {
    if (!ready || panel || exitOpen() || document.hidden || destroyed) return;
    mobileRunning = !mobileRunning; refreshRunChoice(); requestRunning(keyboardRunning || mobileRunning); return;
  }
  if (['profile', 'fleet', 'invite', 'help'].includes(action)) { openPanel(action, null, action === 'fleet' ? trigger : undefined); return; }
  if (action === 'go-dock') { closePanel(); go('dock'); return; }
  if (action === 'save-profile') { await saveProfile(trigger); return; }
  if (action === 'launch') { await launch(trigger); return; }
  if (action === 'locate') { const id = selectedId; closePanel(); world.focusBoat(id); $('#sea-return-camera').hidden = false; return; }
  if (action === 'camera') { world?.resetView(); if (sledWatching) { sledWatching = false; updateSledHud(); } closeCameraMenu();$('#sea-world').focus({preventScroll:true});return; }
  if (action === 'delete-question') { sheetBody.querySelector('.sea-confirm').hidden = false; sheetBody.querySelector('[data-action="delete-cancel"]').focus({ preventScroll: true }); return; }
  if (action === 'delete-cancel') { dismissBoatDeleteConfirmation(); return; }
  if (action === 'delete-confirm') { await deleteCurrent(trigger); return; }
  if (action === 'copy-invite') { await copyInvite(); return; }
  if (action === 'native-share') {
    const url = shareableInviteUrl();
    if (!url) return;
    if (typeof navigator.share !== 'function') { await copyInvite(url); return; }
    const isCurrent=panelScope.capture();
    try { await navigator.share({ title: '달빛별모래 | 오세이', text: greetings[greeting], url }); }
    catch (error) { if (isCurrent()&&error.name !== 'AbortError') await copyInvite(url); }
  }
});
root.addEventListener('input', event => {
  if (event.target.id === 'sea-name-input' && profileDraft) profileDraft.nickname = event.target.value;
  if (event.target.id === 'sea-volume') { const value = Number(event.target.value) / 100; harborAudio.setVolume(value); $('#sea-volume-value').textContent = Math.round(value * 100) + '%'; try { localStorage.setItem(volumeKey, String(value)); } catch {} }
  if (event.target.id === 'sea-letter-input') { const chars = [...event.target.value]; if (chars.length > 80) event.target.value = chars.slice(0, 80).join(''); $('#sea-letter-count').textContent = String([...event.target.value].length); rememberComposeDraft(); }
});
function closeOutsideMenus(event) {
  if (!cameraPopover.hidden && !cameraPopover.contains(event.target) && !cameraMenuButton.contains(event.target)) closeCameraMenu();
  if (!chatPopover.hidden && !chatPopover.contains(event.target) && !chatButton.contains(event.target)) closeChatMenu();
}
document.addEventListener('pointerdown', closeOutsideMenus);
document.addEventListener('focusin', closeOutsideMenus);
document.addEventListener('keydown',event=>{if(event.key!=='Escape'||panel)return;if(waitingForSled()){event.preventDefault();cancelSledWaiting();}else if(stargazing){event.preventDefault();world.setStargazing(false);}else if(!chatPopover.hidden){event.preventDefault();closeChatMenu(true);}else if(!cameraPopover.hidden){event.preventDefault();closeCameraMenu();focusHudControl(cameraMenuButton);}});
root.addEventListener('change', event => {
  if (event.target.name === 'sea-report-reason') guestReporter?.setReason(event.target.value);
  if (event.target.name === 'sea-quality' && ['auto','clear','save'].includes(event.target.value)) { qualityMode=event.target.value;world?.setQuality(qualityMode);try{localStorage.setItem(qualityKey,qualityMode);}catch{} refreshQualityReport(); }
  if (event.target.name === 'sea-gender' && profileDraft) profileDraft.gender = event.target.value;
  if (event.target.name === 'sea-avatar-color' && palette[event.target.value] && profileDraft) profileDraft.color = event.target.value;
  if (event.target.name === 'sea-badge' && badgeById(event.target.value) && profileDraft) profileDraft.badge = event.target.value;
  if (panel === 'profile' && ['sea-gender', 'sea-avatar-color', 'sea-badge'].includes(event.target.name)) world?.setLocalAvatar({ ...profileDraft, nickname: $('#sea-name-input').value, color: palette[profileDraft.color].hex });
  if (event.target.name === 'sea-paper-color' && palette[event.target.value]) paperColor = event.target.value;
  if (event.target.id === 'sea-mining-glow') { pendingBoatLaunch = null; rememberComposeDraft(); }
  if (event.target.name === 'sea-greeting' && greetings[event.target.value]) { greeting = event.target.value; sheetBody.querySelector('.sea-invite-card p').textContent = greetings[greeting]; refreshMeetInvite(); }
});
const emoteIcons = {
  wave: '<path d="m8 13-2-3a1.5 1.5 0 0 0-2 2l4 6a6 6 0 0 0 11-3V9a1.5 1.5 0 0 0-3 0v3-7a1.5 1.5 0 0 0-3 0v6-7a1.5 1.5 0 0 0-3 0v8-5a1.5 1.5 0 0 0-3 0v6M3 4 1 3M20 3l2-1"/>',
  cheer: '<path d="m3 5 5 5h8l5-5M8 10v6l-3 5M16 10v6l3 5M12 10v7M9 21l3-4 3 4"/><circle cx="12" cy="5" r="2"/>',
  dance: '<path d="M9 18V5l11-2v13M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>',
  laugh: '<circle cx="12" cy="12" r="9"/><path d="m6 9 2-1 2 1m4 0 2-1 2 1M7 13h10a5 5 0 0 1-10 0Z"/>',
  heart: '<path d="M20.8 4.6a5.4 5.4 0 0 0-7.6 0L12 5.8l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.8a5.4 5.4 0 0 0 0-7.6Z"/>',
  sad: '<circle cx="12" cy="12" r="9"/><path d="M8 9h.01M16 9h.01M8 17s1-3 4-3 4 3 4 3"/>',
};
const emoteOptions = EMOTES.map(emote => {
  const option = el('button', 'sea-emote-option'); option.type = 'button'; option.dataset.emote = emote.id;
  option.setAttribute('aria-keyshortcuts', String(emote.key)); option.setAttribute('aria-pressed', 'false');
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('class', 'sea-icon'); icon.setAttribute('viewBox', '0 0 24 24'); icon.setAttribute('fill', 'none'); icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = emoteIcons[emote.id];
  option.append(icon, el('span', '', emote.label), el('kbd', '', String(emote.key))); return option;
});
$('#sea-emote-options').append(...emoteOptions);
$('#sea-chat-options').append(...QUICK_PHRASES.map(phrase => {
  const option = el('button', 'sea-emote-option sea-chat-option', phrase.label);
  option.type = 'button'; option.dataset.quickPhrase = phrase.id; option.disabled = true; return option;
}));
emoteMenu = bindSeaEmotePopover({ trigger: emoteButton, popover: emotePopover, options: emoteOptions, target: document,
  isEnabled: () => ready && !panel && !exitOpen() && !skippingOpen() && root.dataset.photo!=='true' && !sledLocked() && !document.hidden && !destroyed,
  isAvailable: () => avatarAction === 'idle' || avatarAction === 'emote',
  onSelect: id => { suppressDockGuidance(); stopWalking(); return world.emote(id) || activeEmote?.id === id; },
  focusWorld: () => $('#sea-world').focus({ preventScroll: true }),
});
refreshEmoteState();
refreshQuickChatState();
controls = bindSeaControls({ target: window, joystick: $('#sea-joystick'), buttons: [...root.querySelectorAll('[data-dir]')],
  isEnabled: () => ready && !panel && !exitOpen() && !skippingOpen() && root.dataset.photo!=='true' && !sledLocked() && !mobileOverlayOpen() && !document.hidden && !destroyed,
  onMove: (x, z) => { moveHeld = Boolean(x || z); if (moveHeld) { if (dockGuidance.isWalkingToDock()) suppressDockGuidance(); mining.cancel(); } requestRunning(keyboardRunning || (mobileRunning && moveHeld)); world?.setInput(x, z); },
  onRunChange: value => { keyboardRunning = value; requestRunning(value || (mobileRunning && moveHeld)); },
  onInteract: interact, onJump: jump, onEmote: chooseEmote, onEmoteMenu: toggleEmoteMenu, onCancelEmote: cancelEmote, onActivity: refreshControlHint,
});
const unbindJumpButton=bindSeaJumpButton({button:jumpButton,target:window,
  isEnabled:()=>ready&&!panel&&!exitOpen()&&!skippingOpen()&&root.dataset.photo!=='true'&&!mobileOverlayOpen()&&!stargazing&&!document.hidden&&!destroyed,
  onJump:jump,onActivity:refreshControlHint,
});
$('#sea-world').addEventListener('pointerdown', () => requestRunning(keyboardRunning || mobileRunning));
finePointer.addEventListener('change', () => { refreshControlHint(); updateSledHud(); });
compactHud.addEventListener('change', updateSledHud);
refreshControlHint();
refreshRunChoice();
changeAtmosphere(atmosphere);
contextButton.setAttribute('aria-keyshortcuts', 'E Enter');
exitGuard=createSeaExitGuard({document,mount:root,onConfirmNavigate:url=>location.assign(url),
  onHomeRequest: () => {
    if (!compactHud.matches || !ready) return false;
    openPanel('brand');
    return true;
  },
  onOpen:()=>{
    if(saving){tell('저장을 마친 뒤 이동해 주세요.');return false;}
    dismissReturnSummary();
    if(panel)closePanel(false,false);
    if(skippingOpen())skippingGame.exit();
    closeCameraMenu();closeChatMenu();emoteMenu?.close();
    if(stargazing)world?.setStargazing(false);
    suppressDockGuidance();mining.cancel();stopWalking();
    root.dataset.exitOpen='true';$('#sea-notice').hidden=true;
    chrome.inert=true;$('#sea-world').inert=true;$('#sea-entrance').inert=true;
    world?.setControlsLocked(true);world?.setPaused(true);return true;
  },onClose:()=>{
    delete root.dataset.exitOpen;$('#sea-entrance').inert=false;
    chrome.inert=Boolean(panel)||!ready;$('#sea-world').inert=Boolean(panel)||!ready;
    world?.setPaused(document.hidden||panel==='mining-info');world?.setControlsLocked(worldControlsLocked());
    resumeIncomingExperienceSoon();
  }
});
cover.addEventListener('keydown', event => {
  event.stopPropagation();
  if (isImeKeyEvent(event) || event.defaultPrevented) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    if (!event.repeat && !saving && !dismissBoatDeleteConfirmation()) dismissPanel();
    return;
  }
  if (event.key !== 'Tab') return;
  const items = [...cover.querySelectorAll('button,input,textarea,a[href]')].filter(node => {
    if (node.disabled || node.tabIndex < 0 || node.closest('[hidden]')) return false;
    if (node.type !== 'radio') return true;
    const group = [...cover.querySelectorAll('input[type="radio"]')].filter(input => input.name === node.name);
    return node === (group.find(input => input.checked) || group[0]);
  });
  const first = items[0], last = items.at(-1);
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
});
reducedMotion.addEventListener('change', event => { world?.setReduced(event.matches); museumView?.setReducedMotion(event.matches || document.hidden); });
document.addEventListener('visibilitychange', () => {
  museumView?.setReducedMotion(document.hidden || reducedMotion.matches);
  if (document.hidden) { dismissReturnSummary(); photoBooth?.close({restoreFocus:false}); finishTravelRequest(); mining.cancel(); emoteMenu.close(); closeChatMenu(); closeCameraMenu(); poseSender.reset(); stopWalking(); world?.setPaused(true); clearTimeout(reconnectTimer); clearInterval(heartbeat); ++socketEpoch; socket?.close(1000, 'background'); connectionState('disconnected'); }
  else { world?.setPaused(panel === 'mining-info'||exitOpen()); world?.setControlsLocked(worldControlsLocked()); if (ready) connect(); resumeIncomingExperienceSoon(); }
});
window.addEventListener('resize', scheduleParkViewport);
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
window.addEventListener('pagehide', () => { cancelAnimationFrame(parkViewportFrame); window.removeEventListener('resize', scheduleParkViewport); exitGuard?.destroy();overlayViewport.destroy();disposeMuseum(); guestReporter?.dispose(); recoveryBackup=null; mining.cancel(); destroyed = true; sledInbox?.destroy(); photoBooth?.destroy(); ++socketEpoch; clearTimeout(travelTimer); clearTimeout(sledRequestTimer); clearTimeout(sledExpiryTimer); clearInterval(sledClockTimer); sledRace=null; sledSteering.destroy(); resetMeetInvite(); stopVerifyingBlock(); clearTimeout(verificationExpiry); clearTimeout(eveningTimer); poseSender.reset(); clearTimeout(reconnectTimer); clearInterval(heartbeat); clearTimeout(quickChatTimer); closeChatMenu(); socket?.close(1000, 'leaving'); controls?.destroy(); unbindJumpButton(); emoteMenu.destroy(); document.removeEventListener('pointerdown', closeOutsideMenus); document.removeEventListener('focusin', closeOutsideMenus); harborAudio.dispose(); for (const boat of ownRecords.values()) boat.text = ''; ownRecords.clear(); sheetBody.replaceChildren(); clearTimeout(skippingRefreshTimer);skippingGame?.destroy();world?.destroy(); avatarLibrary?.dispose(); });

try {
  let session;
  try { session = await api('/api/sea/session', { method: 'POST', body: initialSessionBody() }); }
  catch(error) { if (error.code !== 'temporarily_restricted') throw error; session = await api('/api/sea/session', { method:'POST',body:requestedRoom?{roomId:requestedRoom}:{} }); }
  me = session.me; roomId = session.roomId; homeRoomId = session.homeRoomId || roomId; loadSocialVisibility();
  if (hasChosenProfile()) saveProfilePreference();
  try { if (sessionStorage.getItem('osey.sea.recovered-room') === roomId) { sessionStorage.removeItem('osey.sea.recovered-room');saveProfilePreference();justRecovered=true; } } catch {}
  const arrival = resolveSeaArrival({ intent: entryIntent, roomId, profileChosen: hasChosenProfile(), recovered: justRecovered });
  returnSummary = createReturnSummary({ arrivalKind: arrival.kind });
  invited = arrival.kind === 'invitation';
  needsFirstStep = arrival.showFirstStep;
  arrivalGuidance = createArrivalGuidance({ invited, firstVisit: needsFirstStep });
  if (entryIntent.greeting) greeting = entryIntent.greeting;
  const current = new URL(location.href);
  current.searchParams.set('room', roomId); current.searchParams.delete('hello');
  if (requestedRoom !== roomId || !pendingMeet) { pendingMeet = null; current.searchParams.delete('meet'); }
  if (requestedRoom !== roomId || !pendingSkipping) { pendingSkipping = null; current.searchParams.delete('skip'); }
  if (requestedRoom !== roomId || !pendingSledChallenge) { pendingSledChallenge = null; current.searchParams.delete('sled'); }
  if (requestedRoom !== roomId || !pendingReply) {
    pendingReply = null;
    const fragment = new URLSearchParams(current.hash.slice(1));
    fragment.delete('reply'); current.hash = fragment.toString();
  }
  history.replaceState(null, '', current);
  $('#sea-self-name').textContent = me.nickname;
  $('#sea-load-text').textContent = '달빛별모래를 준비하고 있어요';
  setSeaLoading(root,'avatars');
  avatarLibrary = createLazyOseyAvatarLibrary({ preferredGender: me.gender });
  setSeaLoading(root,'world');
  const preferredAtmosphere = atmosphere;
  world = createOseyWorld(THREE, $('#sea-world'), {
    createAvatar: identity => avatarLibrary.create(identity.id === null ? { ...identity, gender: me.gender } : identity),
    onQualityReport: () => refreshQualityReport(),
    onZoneChange: changeZone, onMoveStop: movementStopped,
    onMoveStart: () => { if (sledWatching) { sledWatching = false; updateSledHud(); } if (avatarAction === 'idle') dockGuidance.moveStarted(); else suppressDockGuidance(); walkStarted(); },
    onInteractionChange: changeInteraction, onPlayerSelect: showPlayer,
    onActionChange: changeAction, onAtmosphereChange: changeAtmosphere,onStargazingChange:changeStargazing,
    onActionSound: event => harborAudio.play(event.type, event),
    onBlockVerify: ({ id }) => verifyBlock(id),
    onBeachAction:request=>{if(!connected||socket?.readyState!==WebSocket.OPEN){tell('해변과 다시 연결된 뒤 놀거리를 이용해 주세요.');return false;}socket.send(JSON.stringify(request));return true;},
    onBeachApproach:({id})=>{suppressDockGuidance();$('#sea-context-caption').textContent=(BEACH_LIFE_COPY[id]?.label||'놀거리')+' 준비 중 · 가까이 걸어가요.';},
    onSkippingRequest:openSkipping,
    onSledRequest:openSledEntry,
    onSledLocalFinish: ({ timeMs }) => { if (ownSled()) { sledLocalTime = timeMs; updateSledClock(); updateSledHud(); } },
    onMiningRequest: startMining,
    onMiningInfo: ({ id }) => showMiningInfo(id),
    onMiningProgress: value => mining.progress(value),
    onMiningReadyToFinish: value => mining.finish(value),
    onMiningCancel: value => mining.cancel(value),
    onMineViewChange: changeParkOverview,
    onViewChange: changed => { $('#sea-return-camera').hidden = !changed; },
    onNavigationBlocked: () => { suppressDockGuidance(); changeInteraction(); tell('길이 잠시 막혔어요. 다른 곳을 눌러 이동해 주세요.'); },
    onNavigationStart: ({ x, z }) => {
      if (dockGuidance.isWalkingToDock() && Math.abs(x) <= 1 && z >= -6.65 && z <= -4.5) dockGuidance.setTarget({ x, z });
      else if (Math.hypot(x, z + 5.9) > .01) { suppressDockGuidance(); changeInteraction(); }
    },
    onRunChange: value => { root.dataset.runRequested = String(value); },
    onBoatSelect: id => { readBoat(id); }, onPose: pose => sendPose(pose),
  });
  world.setQuality(qualityMode);
  world.setLocalAvatar({ ...me, color: palette[me.color].hex }); applyOwnWardrobe(session.wardrobeState, {notify:false}); world.setReduced(reducedMotion.matches); world.setAtmosphere(preferredAtmosphere,true); changeAtmosphere(preferredAtmosphere);
  for (const boat of session.mine || []) ownRecords.set(boat.id, boat);
  for (const boat of session.boats || []) upsertBoat(boat, false);
  initializeSkippingGame();skippingGame.sync(session.skipping);
  refreshEveningScene();
  mining.sync(session.mining);
  if (session.mining?.active?.actionId) api(roomPath('/mining'), { method: 'POST', body: { action: 'cancel', actionId: session.mining.active.actionId }, keepalive: true }).catch(() => {});
  setSeaLoading(root,'ready');
  ready = true; root.dataset.ready = 'true'; contextButton.disabled = false;$('#sea-star-button').disabled=false; changeAction({ action: world.getPose()?.action || 'idle' }); chrome.inert = false; $('#sea-world').inert = false; $('#sea-loading').hidden = true;
  initializeSledInbox(); void sledInbox.load();
  connect();
  if (!hasChosenProfile()) openPanel('profile'); else if(justRecovered)tell('이 해변의 캐릭터와 종이배 기록을 가져왔어요.');else showArrivalGuidance();
  resumeIncomingExperienceSoon();
} catch (error) {
  setSeaLoading(root,'error');
  root.dataset.ready = 'error'; $('#sea-load-text').textContent = '해변을 열지 못했어요.'; $('#sea-load-detail').textContent = error.message;
  const retry = button('retry', '다시 연결하기'); retry.addEventListener('click', () => location.reload()); $('#sea-loading').append(retry);
  if (['room_full','room_locked'].includes(error.code)) { const another = button('new-beach', '새 해변으로 가기', 'sea-secondary'); another.addEventListener('click', newBeach); $('#sea-loading').append(another); }
}
