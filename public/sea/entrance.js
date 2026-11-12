import { createSeaExitGuard } from './exit-guard.js';
import { bindOverlayViewport } from './overlay-viewport.js';
import { setSeaLoading } from './loading-state.js';
/** Bind the small entrance before requesting the 3D application and its assets. */
export function waitForSeaEntrance(root) {
  const entrance = root.querySelector('#sea-entrance');
  const start = root.querySelector('#sea-enter-button');
  if (!entrance || !start) return Promise.resolve();
  const invitation = new URLSearchParams(location.search);
  if (invitation.has('room') && (['rest', 'work', 'quiet'].includes(invitation.get('hello')) || invitation.has('skip') || location.hash.startsWith('#reply='))) {
    entrance.querySelector('.sea-entrance-eyebrow').textContent = '친구가 초대한 해변이에요';
    start.querySelector('span').textContent = '초대받은 해변 들어가기';
  }
  return new Promise(resolve => {
    const enter = () => {
      start.disabled = true;
      entrance.hidden = true;
      root.dataset.entered = 'true';
      setSeaLoading(root,'connect');
      root.querySelector('#sea-loading').inert = false;
      root.querySelector('#sea-loading').focus({ preventScroll: true });
      resolve();
    };
    try {
      const room = invitation.get('room');
      const returningHome = room && sessionStorage.getItem('osey.sea.return-room') === room;
      const recovered = room && sessionStorage.getItem('osey.sea.recovered-room') === room;
      if (returningHome || recovered) {
        if (returningHome) sessionStorage.removeItem('osey.sea.return-room');
        enter();
        return;
      }
    } catch { /* A browser without storage can still use the entrance. */ }
    start.addEventListener('click', enter, { once: true });
    start.disabled = false;
  });
}

const root = typeof document === 'undefined' ? null : document.getElementById('sea-app');
if (root) {
  const entrance=root.querySelector('#sea-entrance');
  const viewport=bindOverlayViewport({root});
  const homeGuard=createSeaExitGuard({document,mount:root,onConfirmNavigate:url=>location.assign(url),onOpen:()=>{entrance.inert=true;},onClose:()=>{entrance.inert=false;}});
  await waitForSeaEntrance(root);
  homeGuard.destroy();viewport.destroy();
  try {
    await import('./app.js');
  } catch {
    setSeaLoading(root,'error');
    root.dataset.ready = 'error';
    root.querySelector('#sea-load-text').textContent = '해변을 열지 못했어요.';
    root.querySelector('#sea-load-detail').textContent = '연결을 확인하고 다시 시도해 주세요.';
    const retry = document.createElement('button');
    retry.type = 'button'; retry.className = 'sea-primary'; retry.textContent = '다시 연결하기';
    retry.addEventListener('click', () => location.reload());
    root.querySelector('.sea-loading-inner').append(retry);
    retry.focus({ preventScroll: true });
  }
}
