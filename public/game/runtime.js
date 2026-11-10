/** @typedef {'ko'|'en'|'zh'|'ja'|'es'|'id'|'vi'} GameLanguage */
const languages = new Set(['ko', 'en', 'zh', 'ja', 'es', 'id', 'vi']);
export function normalizeGameLanguage(value) {
  return value === 'zh-CN' ? 'zh' : languages.has(value) ? value : 'ko';
}
export function localizedGameLinks(language) {
  const locale = normalizeGameLanguage(language);
  const prefix = locale === 'ko' ? '' : '/' + (locale === 'zh' ? 'zh-CN' : locale);
  return { home: prefix || '/', academy: prefix + '/academy' };
}
export function readPlayerMessage(event, source, origin) {
  if (!source || event.source !== source || event.origin !== origin) return null;
  const data = event.data;
  if (!data || typeof data !== 'object' || Array.isArray(data) || !languages.has(data.language)) return null;
  if (data.type === 'osey-game-state') return typeof data.active === 'boolean' ? { type: data.type, language: data.language, active: data.active } : null;
  if (data.type === 'osey-game-exit-request') return data.target === 'academy' ? { type: data.type, language: data.language, target: data.target } : null;
  if (data.type !== 'osey-game-language' && data.type !== 'osey-game-ready' && data.type !== 'osey-game-error') return null;
  return { type: data.type, language: data.language };
}
/** Only published local screens can become a game return destination. */
export function readGameReturnContext(value, { origin, referrer, game, now, maxAge = 60000 }) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.version !== 1 ||
      typeof value.token !== 'string' || !/^[A-Za-z0-9_-]{12,80}$/.test(value.token) || typeof value.from !== 'string' || value.from.length > 2048 ||
      typeof value.game !== 'string' || !/^\/game\?lang=(?:ko|en|zh|ja|es|id|vi)$/.test(value.game) || value.game !== game ||
      !Number.isFinite(value.scrollY) || value.scrollY < 0 || value.scrollY > 100000 ||
      !(value.focusId === null || typeof value.focusId === 'string' && /^[A-Za-z][A-Za-z0-9_:.-]{0,159}$/.test(value.focusId)) ||
      !Number.isFinite(value.createdAt) || value.createdAt > now + 1000 || now - value.createdAt > maxAge ||
      !value.from.startsWith('/') || value.from.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(value.from)) return null;
  try {
    encodeURI(value.from);
    const pathname = value.from.split(/[?#]/, 1)[0];
    if (/%(?:2f|5c|2e)/i.test(pathname) || /(?:^|\/)\.{1,2}(?:\/|$)/.test(pathname)) return null;
    const path = pathname.replace(/^\/(?:en|zh-CN|ja|es|id|vi)(?=\/|$)/, '') || '/';
    if (!/^(?:\/|\/(?:about|start|nodes|staking|support|search|dashboard|analytics|share\/osey)|\/guides(?:\/[a-z0-9-]{1,120})?|\/academy(?:\/(?:0[1-8]|bitcoin(?:\/(?:resources|[a-z0-9-]{1,120}|topics\/[a-z0-9-]{1,120}))?))?)$/.test(path)) return null;
    const target = new URL(value.from, origin), previous = new URL(referrer);
    if (target.origin !== origin || previous.origin !== origin || previous.pathname !== target.pathname || previous.search !== target.search) return null;
    return { version: 1, token: value.token, from: value.from, game: value.game, scrollY: value.scrollY, focusId: value.focusId, createdAt: value.createdAt };
  } catch { return null; }
}

/** A single same-document guard exists only while a round is unfinished. */
export function createGameExitGuard(win, callbacks) {
  const key = 'oseyGameExitV1';
  const oldGuard = typeof win.history.state?.[key] === 'string' && win.history.state[key].length <= 100 ? win.history.state[key] : null;
  const id = oldGuard || win.crypto?.randomUUID?.() || String(Date.now()) + Math.random();
  const base = win.history.state?.oseyGameBaseV1;
  const canGuard = typeof base?.canGuard === 'boolean' ? base.canGuard : !!oldGuard || win.history.length > 1;
  win.history.replaceState({ ...win.history.state, oseyGameBaseV1: { canGuard } }, '', win.location.href);
  let active = false, permitted = false, pending = null, queued = null;
  let installed = !!oldGuard, atGuard = installed, cleaning = false;
  const unload = event => { if (active && !permitted) { event.preventDefault(); event.returnValue = ''; } };
  function pushGuard() {
    if (installed && atGuard || !canGuard) return;
    win.history.pushState({ ...win.history.state, [key]: id }, '', win.location.href);
    installed = true; atGuard = true;
  }
  function cleanGuard() {
    if (cleaning || !installed || !atGuard) return;
    cleaning = true; win.history.back();
  }
  function finish(action) {
    if (!action) return;
    permitted = true; win.removeEventListener('beforeunload', unload);
    if (action.kind === 'back') {
      if (installed && atGuard) win.history.go(-2);
      else win.history.back();
    } else if (action.kind === 'href') {
      if (cleaning || installed && atGuard) { queued = action; cleanGuard(); }
      else win.location.assign(action.href);
    }
  }
  function request(action) {
    if (!active || permitted) { finish(action); return; }
    if (pending) return;
    pending = action; callbacks.pause(); callbacks.confirm();
  }
  win.addEventListener('popstate', event => {
    atGuard = event.state?.[key] === id;
    if (cleaning) {
      cleaning = false; installed = false; atGuard = false;
      const action = queued; queued = null;
      if (action) finish(action);
      else if (active && !permitted) pushGuard();
      return;
    }
    if (permitted || atGuard) return;
    if (installed && active) { installed = false; pushGuard(); request({ kind: 'back' }); }
    else installed = false;
  });
  win.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    permitted = false; installed = win.history.state?.[key] === id; atGuard = installed;
    if (active) { pushGuard(); win.addEventListener('beforeunload', unload); callbacks.resume(); }
  });
  if (installed) cleanGuard();
  return {
    setActive(value) {
      if (active === value) return;
      active = value;
      if (active) { permitted = false; win.addEventListener('beforeunload', unload); if (!cleaning) pushGuard(); }
      else { win.removeEventListener('beforeunload', unload); cleanGuard(); }
    },
    request,
    keep() { if (!pending) return; pending = null; callbacks.resume(); },
    leave() { const action = pending; pending = null; finish(action); },
  };
}

export function makePlayerDocument(source, language) {
  if (typeof source !== 'string' || !/<head>/i.test(source)) throw new Error('Invalid game document');
  const script = '<script>window.__OSEY_GAME_LANG=' + JSON.stringify(normalizeGameLanguage(language)) + ';<\/script>';
  return source.replace(/<head>/i, '<head>' + script);
}
export const gameCopy = {
  ko: { title: '출항! 오세이호', home: '사이트 홈', academy: 'OSEY 아카데미', loading: '오세이호를 준비하고 있어요.', error: '게임을 불러오지 못했어요. 다시 시도해 주세요.', retry: '다시 시도' },
  en: { title: 'Set Sail! OSEY', home: 'Website home', academy: 'OSEY Academy', loading: 'Getting the OSEY ready.', error: 'The game could not load. Please try again.', retry: 'Try again' },
  zh: { title: '起航！OSEY号', home: '网站首页', academy: 'OSEY 学院', loading: '正在准备 OSEY 号。', error: '游戏加载失败，请重试。', retry: '重试' },
  ja: { title: '出航！オセイ号', home: 'サイトのホーム', academy: 'OSEY アカデミー', loading: 'オセイ号を準備しています。', error: 'ゲームを読み込めませんでした。もう一度お試しください。', retry: 'もう一度試す' },
  es: { title: '¡Zarpamos! OSEY', home: 'Inicio del sitio', academy: 'Academia OSEY', loading: 'Preparando el OSEY.', error: 'No se pudo cargar el juego. Inténtalo de nuevo.', retry: 'Reintentar' },
  id: { title: 'Berlayar! OSEY', home: 'Beranda situs', academy: 'Akademi OSEY', loading: 'Menyiapkan kapal OSEY.', error: 'Game tidak dapat dimuat. Silakan coba lagi.', retry: 'Coba lagi' },
  vi: { title: 'Ra khơi! OSEY', home: 'Trang chủ web', academy: 'Học viện OSEY', loading: 'Đang chuẩn bị tàu OSEY.', error: 'Không tải được trò chơi. Vui lòng thử lại.', retry: 'Thử lại' },
};

const exitCopy = {
  ko: { back: '보던 화면으로', leaveTitle: '게임에서 나갈까요?', leaveBody: '진행 중인 판은 저장되지 않아요. 완료한 도시와 별 기록은 유지돼요.', keep: '계속하기', leave: '나가기' },
  en: { back: 'Back to page', leaveTitle: 'Leave the game?', leaveBody: 'The current round is not saved. Completed cities and stars are kept.', keep: 'Keep playing', leave: 'Leave' },
  zh: { back: '返回刚才页面', leaveTitle: '离开游戏？', leaveBody: '当前这一局不会保存。已完成的城市和星级记录会保留。', keep: '继续游戏', leave: '离开' },
  ja: { back: '元のページへ', leaveTitle: 'ゲームを終了しますか？', leaveBody: 'プレイ中のラウンドは保存されません。クリアした都市と星の記録は残ります。', keep: 'ゲームを続ける', leave: '終了する' },
  es: { back: 'Volver a la página', leaveTitle: '¿Salir del juego?', leaveBody: 'La partida actual no se guarda. Se conservan las ciudades completadas y las estrellas.', keep: 'Seguir jugando', leave: 'Salir' },
  id: { back: 'Kembali ke halaman', leaveTitle: 'Keluar dari game?', leaveBody: 'Ronde yang sedang dimainkan tidak disimpan. Kota yang selesai dan bintang tetap tersimpan.', keep: 'Lanjut bermain', leave: 'Keluar' },
  vi: { back: 'Về trang trước', leaveTitle: 'Rời trò chơi?', leaveBody: 'Lượt đang chơi sẽ không được lưu. Các thành phố đã hoàn thành và số sao vẫn được giữ.', keep: 'Chơi tiếp', leave: 'Rời đi' },
};
for (const language of languages) Object.assign(gameCopy[language], exitCopy[language]);

export function setGameLinkLabel(link, text) {
  const label = link.querySelector?.('[data-game-label]');
  if (label) label.textContent = text;
  else link.textContent = text;
  link.setAttribute('aria-label', text);
}

export function mountGame(doc, win) {
  const frame = doc.getElementById('gameFrame');
  const panel = doc.getElementById('loadScreen');
  const status = doc.getElementById('gameStatus');
  const retry = doc.getElementById('gameRetry');
  const returnLink = doc.getElementById('returnLink');
  const dialog = doc.getElementById('leaveDialog');
  const keep = doc.getElementById('leaveKeep');
  const leave = doc.getElementById('leaveConfirm');
  let language = normalizeGameLanguage(new URLSearchParams(win.location.search).get('lang'));
  let attempt = 0, timer, controller, ready = false, lastFocus, exitTrigger = null;
  let returnContext = null;
  const initialGame = '/game?lang=' + language;
  try {
    const saved = win.history.state?.oseyGameReturnV1;
    if (saved) returnContext = readGameReturnContext(saved, { origin: win.location.origin, referrer: new URL(saved.from, win.location.origin).href, game: saved.game, now: Date.now(), maxAge: 30 * 60 * 1000 });
    if (!returnContext && win.history.length > 1 && !win.opener) {
      const pending = JSON.parse(win.sessionStorage.getItem('osey-game-return-v1') || 'null');
      if (win.sessionStorage.getItem('osey-game-entry-used-v1') !== pending?.token) returnContext = readGameReturnContext(pending, { origin: win.location.origin, referrer: doc.referrer, game: initialGame, now: Date.now() });
      if (returnContext) win.sessionStorage.setItem('osey-game-entry-used-v1', returnContext.token);
    }
  } catch { returnContext = null; }
  if (returnContext) win.history.replaceState({ ...win.history.state, oseyGameReturnV1: returnContext }, '', win.location.href);
  function tellPlayer(type) { frame.contentWindow?.postMessage({ type }, win.location.origin); }
  function closeDialog() {
    if (dialog.open) dialog.close();
    if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
  }
  const guard = createGameExitGuard(win, {
    pause: () => tellPlayer('osey-game-pause-for-exit'),
    resume: () => tellPlayer('osey-game-resume-after-exit'),
    confirm() {
      lastFocus = exitTrigger?.isConnected ? exitTrigger : doc.activeElement;
      if (dialog.open) return;
      if (typeof dialog.showModal === 'function') { dialog.showModal(); keep.focus(); }
      else if (win.confirm(gameCopy[language].leaveBody)) guard.leave();
      else guard.keep();
    },
  });
  function stay() { closeDialog(); guard.keep(); }
  keep.addEventListener('click', stay);
  leave.addEventListener('click', () => { closeDialog(); guard.leave(); });
  dialog.addEventListener('cancel', event => { event.preventDefault(); stay(); });
  function acceptedClick(event, link) {
    return !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && (!link.target || link.target === '_self') && !link.hasAttribute('download');
  }
  function requestToolbarExit(action, link) {
    const previous = exitTrigger;
    exitTrigger = link;
    try { guard.request(action); }
    finally { exitTrigger = previous; }
  }
  for (const key of ['home', 'academy']) {
    const link = doc.getElementById(key + 'Link');
    link.addEventListener('click', event => {
      if (!acceptedClick(event, link)) return;
      event.preventDefault(); requestToolbarExit({ kind: 'href', href: localizedGameLinks(language)[key] }, link);
    });
  }
  returnLink.addEventListener('click', event => {
    if (!returnContext || !acceptedClick(event, returnLink)) return;
    event.preventDefault(); requestToolbarExit({ kind: 'back' }, returnLink);
  });
  function render() {
    const copy = gameCopy[language], links = localizedGameLinks(language);
    doc.documentElement.lang = language === 'zh' ? 'zh-CN' : language;
    doc.title = copy.title + ' | OSEY';
    doc.getElementById('gameTitle').textContent = copy.title;
    for (const key of ['home', 'academy']) {
      const link = doc.getElementById(key + 'Link');
      setGameLinkLabel(link, copy[key]); link.href = links[key];
    }
    returnLink.hidden = !returnContext;
    setGameLinkLabel(returnLink, copy.back);
    if (returnContext) returnLink.href = returnContext.from;
    doc.querySelector('.bar').classList.toggle('with-return', !!returnContext);
    doc.getElementById('leaveTitle').textContent = copy.leaveTitle;
    doc.getElementById('leaveBody').textContent = copy.leaveBody;
    keep.textContent = copy.keep; leave.textContent = copy.leave;
    frame.title = copy.title; retry.textContent = copy.retry;
    if (!ready) status.textContent = retry.hidden ? copy.loading : copy.error;
  }
  function fail(id) {
    if (id !== attempt || ready) return;
    clearTimeout(timer); controller?.abort();
    panel.hidden = false; retry.hidden = false; status.textContent = gameCopy[language].error;
  }
  win.addEventListener('message', event => {
    const message = readPlayerMessage(event, frame.contentWindow, win.location.origin);
    if (!message) return;
    if (message.type === 'osey-game-error') { fail(attempt); return; }
    if (message.type === 'osey-game-state') { guard.setActive(message.active); return; }
    if (message.type === 'osey-game-exit-request') { guard.request({ kind: 'href', href: localizedGameLinks(language).academy }); return; }
    language = message.language;
    const url = new URL(win.location.href); url.searchParams.set('lang', language);
    win.history.replaceState(win.history.state, '', url.pathname + url.search + url.hash);
    if (message.type === 'osey-game-ready') {
      ready = true; clearTimeout(timer); panel.hidden = true;
    }
    render();
  });
  async function load() {
    const id = ++attempt; ready = false; guard.setActive(false);
    clearTimeout(timer); controller?.abort(); controller = new AbortController();
    panel.hidden = false; retry.hidden = true; render();
    timer = win.setTimeout(() => fail(id), 30000);
    try {
      const response = await win.fetch('/game/player.html', { signal: controller.signal, credentials: 'same-origin' });
      if (!response.ok) throw new Error('Game unavailable');
      const source = await response.text();
      if (id !== attempt) return;
      frame.srcdoc = makePlayerDocument(source, language);
    } catch { fail(id); }
  }
  retry.addEventListener('click', load);
  render(); load();
}
