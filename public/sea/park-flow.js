/** Read-only explanation of the educational cycle, not a real network monitor. */
export function parkFlowStage(state={}) {
 if(state.status==='reward')return state.available?3:null;
 if(state.status==='finishing')return 3;
 if(!['starting','active'].includes(state.status))return null;
 if(state.phase==='validate')return Number.isFinite(state.progress)&&state.progress>=.972?3:2;
 return state.phase==='found'?1:0;
}
export function renderParkFlow(element,state) {
 if(!element)return;const current=parkFlowStage(state);
 for(const [index,item]of [...element.querySelectorAll('[data-flow-step]')].entries()){
  if(index===current){if(item.getAttribute('aria-current')!=='step')item.setAttribute('aria-current','step');}
  else if(item.getAttribute('aria-current')!==null)item.removeAttribute('aria-current');
 }
}
