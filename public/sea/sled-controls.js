const keys = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };

export function bindSledSteering({ target, buttons, onSteer }) {
  const held = new Map();
  const remove = [];
  let enabled = false, direction = 0, pulseTimer;
  let landscape = target.innerWidth > target.innerHeight;

  function listen(node, type, fn) {
    node.addEventListener(type, fn);
    remove.push(() => node.removeEventListener(type, fn));
  }
  function publish() {
    const next = Math.sign([...held.values()].reduce((sum, value) => sum + value, 0));
    if (next === direction) return;
    direction = next;
    for (const button of buttons) button.dataset.held = String(direction === Number(button.dataset.steer));
    onSteer(direction);
  }
  function release(id) {
    if (held.delete(id)) publish();
  }
  function reset() {
    clearTimeout(pulseTimer);
    held.clear();
    publish();
  }

  for (const button of buttons) {
    const value = Number(button.dataset.steer);
    listen(button, 'pointerdown', event => {
      if (!enabled || event.button !== 0) return;
      event.preventDefault();
      try { button.setPointerCapture?.(event.pointerId); } catch { /* The window also listens for release. */ }
      held.set(event.pointerId, value);
      publish();
    });
    listen(button, 'lostpointercapture', event => release(event.pointerId));
    listen(button, 'click', event => {
      if (!enabled || event.detail !== 0) return;
      clearTimeout(pulseTimer);
      held.set('assistive', value);
      publish();
      pulseTimer = setTimeout(() => release('assistive'), 420);
    });
  }
  for (const type of ['pointerup', 'pointercancel']) listen(target, type, event => release(event.pointerId));
  listen(target, 'keydown', event => {
    if (!enabled || event.metaKey || event.ctrlKey || event.altKey || !Object.hasOwn(keys, event.code)) return;
    event.preventDefault();
    held.set(event.code, keys[event.code]);
    publish();
  });
  listen(target, 'keyup', event => release(event.code));
  listen(target, 'blur', reset);
  listen(target, 'resize', () => {
    const next = target.innerWidth > target.innerHeight;
    if (next === landscape) return;
    landscape = next;
    // The old touch location no longer matches the button after rotation.
    for (const id of held.keys()) if (typeof id === 'number') held.delete(id);
    publish();
  });

  return {
    setEnabled(value) { enabled = value; if (!value) reset(); },
    destroy() { enabled = false; reset(); for (const fn of remove) fn(); },
  };
}
