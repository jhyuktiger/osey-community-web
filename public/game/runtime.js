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
  if (data.type !== 'osey-game-language' && data.type !== 'osey-game-ready') return null;
  return { type: data.type, language: data.language };
}
export function makePlayerDocument(source, language) {
  if (typeof source !== 'string' || !/<head>/i.test(source)) throw new Error('Invalid game document');
  const script = '<script>window.__OSEY_GAME_LANG=' + JSON.stringify(normalizeGameLanguage(language)) + ';<\/script>';
  return source.replace(/<head>/i, '<head>' + script);
}
export const gameCopy = {
  ko: { title: '출항! 오세이호', home: 'OSEY 홈', academy: 'OSEY 아카데미', loading: '오세이호를 준비하고 있어요.', error: '게임을 불러오지 못했어요. 다시 시도해 주세요.', retry: '다시 시도' },
  en: { title: 'Set Sail! OSEY', home: 'OSEY Home', academy: 'OSEY Academy', loading: 'Getting the OSEY ready.', error: 'The game could not load. Please try again.', retry: 'Try again' },
  zh: { title: '起航！OSEY号', home: 'OSEY 首页', academy: 'OSEY 学院', loading: '正在准备 OSEY 号。', error: '游戏加载失败，请重试。', retry: '重试' },
  ja: { title: '出航！オセイ号', home: 'OSEY ホーム', academy: 'OSEY アカデミー', loading: 'オセイ号を準備しています。', error: 'ゲームを読み込めませんでした。もう一度お試しください。', retry: 'もう一度試す' },
  es: { title: '¡Zarpamos! OSEY', home: 'Inicio OSEY', academy: 'Academia OSEY', loading: 'Preparando el OSEY.', error: 'No se pudo cargar el juego. Inténtalo de nuevo.', retry: 'Reintentar' },
  id: { title: 'Berlayar! OSEY', home: 'Beranda OSEY', academy: 'Akademi OSEY', loading: 'Menyiapkan kapal OSEY.', error: 'Game tidak dapat dimuat. Silakan coba lagi.', retry: 'Coba lagi' },
  vi: { title: 'Ra khơi! OSEY', home: 'Trang chủ OSEY', academy: 'Học viện OSEY', loading: 'Đang chuẩn bị tàu OSEY.', error: 'Không tải được trò chơi. Vui lòng thử lại.', retry: 'Thử lại' },
};

export function mountGame(doc, win) {
  const frame = doc.getElementById('gameFrame');
  const panel = doc.getElementById('loadScreen');
  const status = doc.getElementById('gameStatus');
  const retry = doc.getElementById('gameRetry');
  let language = normalizeGameLanguage(new URLSearchParams(win.location.search).get('lang'));
  let attempt = 0, timer, controller, ready = false;
  function render() {
    const copy = gameCopy[language], links = localizedGameLinks(language);
    doc.documentElement.lang = language === 'zh' ? 'zh-CN' : language;
    doc.title = copy.title + ' | OSEY';
    doc.getElementById('gameTitle').textContent = copy.title;
    for (const key of ['home', 'academy']) {
      const link = doc.getElementById(key + 'Link');
      link.textContent = copy[key]; link.href = links[key];
    }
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
    language = message.language;
    const url = new URL(win.location.href); url.searchParams.set('lang', language);
    win.history.replaceState(null, '', url.pathname + url.search + url.hash);
    if (message.type === 'osey-game-ready') {
      ready = true; clearTimeout(timer); panel.hidden = true;
    }
    render();
  });
  async function load() {
    const id = ++attempt; ready = false;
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
