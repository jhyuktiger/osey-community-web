/** Discrete completed preparation phases, never a fabricated download percentage. */
const stages = Object.freeze({
  connect: {step:1,detail:'해변에 연결하고 있어요.'},
  avatars: {step:2,detail:'함께 걸을 캐릭터를 불러오고 있어요.'},
  world: {step:3,detail:'바다와 해변을 준비하고 있어요.'},
  ready: {step:4,detail:'해변이 준비됐어요.'},
});
export function setSeaLoading(root, phase) {
  const scene=root.querySelector('#sea-loading-scene');
  if(!scene)return false;
  if(phase==='error'){
    scene.dataset.state='error';
    scene.removeAttribute('aria-valuenow');
    scene.setAttribute('aria-valuetext','연결을 확인하고 다시 시도해 주세요.');
    return true;
  }
  const next=stages[phase];
  if(!next||scene.dataset.state==='error')return false;
  const previous=Number(scene.getAttribute('aria-valuenow')||0);
  if(next.step<previous)return false;
  scene.dataset.state=phase;
  scene.style.setProperty('--loading-fill',String(next.step/4));
  scene.setAttribute('aria-valuenow',String(next.step));
  scene.setAttribute('aria-valuetext',next.detail);
  const detail=root.querySelector('#sea-load-detail');
  if(detail)detail.textContent=next.detail;
  return true;
}
