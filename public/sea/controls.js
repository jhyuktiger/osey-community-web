import { EMOTES } from './harbor-actions.js';

// Physical keys remain usable when the keyboard's active layout is Korean.
const directions = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
const fallbackKeys = { ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
const vectors = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const editable = target => Boolean(target?.isContentEditable || target?.closest?.('input,textarea,select,[contenteditable],[role="textbox"]'));
const interactive = target => editable(target) || Boolean(target?.closest?.('button,a,[role="button"],[role="link"]'));

/** A third touch can jump immediately without releasing a movement/camera touch. */
export function bindSeaJumpButton({button,target,isEnabled,onJump,onActivity=()=>{}}) {
  let pointer=null;
  const removers=[];
  const listen=(node,type,fn)=>{node.addEventListener(type,fn);removers.push(()=>node.removeEventListener(type,fn));};
  const ready=()=>!button.disabled&&isEnabled();
  listen(button,'pointerdown',event=>{
    if(!ready()||pointer!==null||event.button!==undefined&&event.button!==0)return;
    event.preventDefault();pointer=event.pointerId;
    try{button.setPointerCapture?.(pointer);}catch{}
    onActivity('pointer');onJump();
  });
  const release=event=>{if(event.pointerId===pointer)pointer=null;};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(button,type,release);
  for(const type of ['pointerup','pointercancel'])listen(target,type,release);
  listen(target,'blur',()=>{pointer=null;});
  listen(button,'click',event=>{
    event.preventDefault();event.stopPropagation();
    if(event.detail===0&&ready()){onActivity('keyboard');onJump();}
  });
  return ()=>{pointer=null;for(const remove of removers)remove();};
}

export function bindSeaControls({ target, buttons, joystick = null, isEnabled, onMove, onInteract, onJump = () => {}, onEmote = () => false, onEmoteMenu = () => false, onCancelEmote = () => false, onRunChange = () => {}, onActivity = () => {}, schedule = setTimeout, cancel = clearTimeout }) {
  const held = new Map();
  const heldShift = new Set();
  const timers = new Set();
  const removeListeners = [];
  let pulseId = 0, destroyed = false, running = false;
  let joystickPointer = null, joystickX = 0, joystickZ = 0;
  const enabled = () => !destroyed && isEnabled();
  function listen(element, type, handler) {
    element.addEventListener(type, handler);
    removeListeners.push(() => element.removeEventListener(type, handler));
  }
  function publish() {
    const active = new Set(held.values());
    let x = joystickX, z = joystickZ;
    for (const direction of active) { x += vectors[direction][0]; z += vectors[direction][1]; }
    const length = Math.max(1, Math.hypot(x, z));
    for (const button of buttons) button.classList.toggle('is-pressed', active.has(button.dataset.dir));
    onMove(x / length, z / length);
  }
  function publishRun(force = false) {
    const next = heldShift.size > 0;
    if (force || next !== running) { running = next; onRunChange(next); }
  }
  function drawJoystick(x = 0, y = 0) {
    if (!joystick) return;
    joystick.style.setProperty('--joystick-x', x + 'px');
    joystick.style.setProperty('--joystick-y', y + 'px');
    joystick.dataset.active = String(joystickPointer !== null);
  }
  function releaseJoystick(publishMove = true) {
    const pointer = joystickPointer;
    joystickPointer = null; joystickX = 0; joystickZ = 0; drawJoystick();
    if (pointer !== null) {
      try { if (joystick.hasPointerCapture?.(pointer)) joystick.releasePointerCapture(pointer); } catch { /* Pointer may already have left the document. */ }
    }
    if (publishMove) publish();
  }
  function reset() {
    held.clear();
    heldShift.clear(); publishRun(true);
    releaseJoystick(false);
    for (const timer of timers) cancel(timer);
    timers.clear(); publish();
  }
  const keyId = event => 'key:' + (event.code || String(event.key || '').toLowerCase());
  const isShift = event => event.code === 'ShiftLeft' || event.code === 'ShiftRight' || (!event.code && event.key === 'Shift');
  listen(target, 'keydown', event => {
    if (event.metaKey || event.ctrlKey || event.altKey) { if (held.size || heldShift.size || joystickPointer !== null) reset(); return; }
    if (!enabled() || event.defaultPrevented || event.isComposing || editable(event.target)) return;
    const isEscape = event.code === 'Escape' || event.key === 'Escape';
    if (isEscape) {
      if (!event.repeat && onCancelEmote() !== false) event.preventDefault();
      return;
    }
    const isG = event.code === 'KeyG' || (!event.code && String(event.key).toLowerCase() === 'g');
    const digit = /^(?:Digit|Numpad)([1-6])$/.exec(event.code || '')?.[1] || (!event.code && /^[1-6]$/.test(event.key) ? event.key : null);
    if (isG || digit) {
      if (event.shiftKey || event.repeat) return;
      const emote = digit ? EMOTES.find(item => String(item.key) === digit) : null;
      const handled = isG ? onEmoteMenu() : emote ? onEmote(emote.id) : false;
      if (handled !== false) { event.preventDefault(); onActivity('keyboard'); }
      return;
    }
    if (isShift(event)) { heldShift.add(keyId(event)); publishRun(); return; }
    const direction = event.code ? directions[event.code] : fallbackKeys[event.key] || fallbackKeys[String(event.key || '').toLowerCase()];
    if (direction) {
      if (event.shiftKey && !heldShift.size) { heldShift.add('modifier'); publishRun(); }
      event.preventDefault(); held.set(keyId(event), direction); onActivity('keyboard'); publish(); return;
    }
    const isSpace = event.code === 'Space' || (!event.code && event.key === ' ');
    if (isSpace && !interactive(event.target)) {
      event.preventDefault();
      if (!event.repeat) { onActivity('keyboard'); onJump(); }
      return;
    }
    const isE = event.code === 'KeyE' || (!event.code && String(event.key).toLowerCase() === 'e');
    const isEnter = event.code === 'Enter' || (!event.code && event.key === 'Enter');
    if (isE || (isEnter && !interactive(event.target))) {
      event.preventDefault();
      if (!event.repeat) { reset(); onActivity('keyboard'); onInteract(); }
    }
  });
  listen(target, 'keyup', event => {
    if (isShift(event)) { heldShift.delete(keyId(event)); heldShift.delete('modifier'); publishRun(); }
    if (held.delete(keyId(event))) { event.preventDefault(); publish(); }
  });
  listen(target, 'blur', reset);
  listen(target, 'focusin', event => { if (editable(event.target)) reset(); });
  const visibilityTarget = target.document || target.ownerDocument;
  if (visibilityTarget?.addEventListener) listen(visibilityTarget, 'visibilitychange', () => { if (visibilityTarget.hidden) reset(); });
  if (joystick) {
    drawJoystick();
    function moveJoystick(event) {
      if (event.pointerId !== joystickPointer) return;
      event.preventDefault(); event.stopPropagation();
      if (!enabled()) { reset(); return; }
      const rect = joystick.getBoundingClientRect();
      const thumbRect = joystick.querySelector('.sea-joystick-thumb')?.getBoundingClientRect();
      const thumb = thumbRect?.width || 44;
      const radius = Math.max(1, (Math.min(rect.width, rect.height) - thumb) / 2 - 4);
      const dx = event.clientX - rect.left - rect.width / 2, dy = event.clientY - rect.top - rect.height / 2;
      const distance = Math.hypot(dx, dy), travel = Math.min(1, distance / radius);
      const strength = Math.max(0, (travel - .12) / .88);
      joystickX = strength ? dx / distance * strength : 0;
      joystickZ = strength ? dy / distance * strength : 0;
      const scale = distance ? Math.min(1, radius / distance) : 0;
      drawJoystick(dx * scale, dy * scale); publish();
    }
    listen(joystick, 'pointerdown', event => {
      if (!enabled() || joystickPointer !== null || (event.button !== undefined && event.button !== 0)) return;
      joystickPointer = event.pointerId;
      try { joystick.setPointerCapture(event.pointerId); } catch { /* Assistive pointer input may not expose capture. */ }
      onActivity('pointer'); moveJoystick(event);
    });
    listen(joystick, 'pointermove', moveJoystick);
    const releasePointer = event => {
      if (event.pointerId !== joystickPointer) return;
      event.preventDefault(); event.stopPropagation(); releaseJoystick();
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(joystick, type, releasePointer);
    // The window fallback also handles the few browsers/assistive inputs that
    // decline pointer capture. An unrelated camera/jump finger is ignored.
    for (const type of ['pointerup', 'pointercancel']) listen(target, type, releasePointer);
    listen(joystick, 'contextmenu', event => event.preventDefault());
    // A captured finger must not retain an anchor after browser chrome or an
    // orientation change moves the base underneath it. Keyboard keys remain held.
    listen(target, 'resize', () => { if (joystickPointer !== null) releaseJoystick(); });
  }
  const releaseDirectionPointer = event => { if (held.delete('pointer:' + event.pointerId)) publish(); };
  // Capture can be unavailable; an outside release still belongs to its held pad pointer.
  for (const type of ['pointerup', 'pointercancel']) listen(target, type, releaseDirectionPointer);
  for (const button of buttons) {
    listen(button, 'pointerdown', event => {
      if (!enabled() || (event.button !== undefined && event.button !== 0)) return;
      event.preventDefault();
      try { button.setPointerCapture(event.pointerId); } catch { /* Capture is unavailable for some synthetic accessibility input. */ }
      held.set('pointer:' + event.pointerId, button.dataset.dir); onActivity('pointer'); publish();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(button, type, releaseDirectionPointer);
    listen(button, 'click', event => {
      // Enter/Space and assistive tools activate a button without a pointer hold.
      if (!enabled() || event.detail !== 0) return;
      const id = 'pulse:' + ++pulseId;
      held.set(id, button.dataset.dir); onActivity('keyboard'); publish();
      const timer = schedule(() => { timers.delete(timer); if (held.delete(id)) publish(); }, 230);
      timers.add(timer);
    });
  }
  return {
    reset,
    destroy() { if (destroyed) return; reset(); destroyed = true; for (const remove of removeListeners) remove(); },
  };
}

/** A non-modal disclosure: native buttons keep Tab navigation and outside focus. */
export function bindSeaEmotePopover({ trigger, popover, options, target, isEnabled, isAvailable, onSelect, focusWorld }) {
  let destroyed = false;
  function close(restoreFocus = false) {
    if (popover.hidden) return false;
    popover.hidden = true; trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus({ preventScroll: true });
    return true;
  }
  function open() {
    if (destroyed || !isEnabled()) return false;
    popover.hidden = false; trigger.setAttribute('aria-expanded', 'true');
    (options.find(option => !option.disabled) || popover).focus({ preventScroll: true });
    return true;
  }
  function outside(event) {
    if (!popover.hidden && !popover.contains(event.target) && !trigger.contains(event.target)) close();
  }
  target.addEventListener('pointerdown', outside); target.addEventListener('focusin', outside);
  return {
    open, close,
    toggle() { return popover.hidden ? open() : close(true); },
    select(id) {
      if (destroyed || !isEnabled() || !isAvailable()) return false;
      const option = options.find(item => item.dataset.emote === id);
      if (!option || option.disabled || onSelect(id) === false) return false;
      close(); focusWorld(); return true;
    },
    destroy() { if (destroyed) return; close(); destroyed = true; target.removeEventListener('pointerdown', outside); target.removeEventListener('focusin', outside); },
  };
}
