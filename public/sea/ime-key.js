export function isImeKeyEvent(event) {
  // WebKit can dispatch compositionend before the confirming keydown, which still reports 229.
  return event.isComposing || event.keyCode === 229;
}
