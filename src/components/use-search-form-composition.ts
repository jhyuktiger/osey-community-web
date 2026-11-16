import { useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react';

export function isCompositionKey(event: KeyboardEvent) {
  // Some IME key events report 229 before isComposing becomes true or after it clears.
  return event.isComposing || event.keyCode === 229;
}

export function useSearchFormComposition() {
  const composing = useRef(false);
  const stopComposing = () => { composing.current = false; };

  return {
    onCompositionStart: () => { composing.current = true; },
    onCompositionEnd: stopComposing,
    onBlur: stopComposing,
    onKeyDown: (event: ReactKeyboardEvent<HTMLFormElement>) => {
      if ((event.key === 'Enter' || event.key === 'Escape') && (composing.current || isCompositionKey(event.nativeEvent))) {
        // Native search inputs can otherwise submit on Enter or clear the query on Escape.
        event.preventDefault();
      }
    },
  };
}
