'use client';

import { Check, Copy, Share2 } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createCopyFeedback } from '@/lib/copy-feedback';
import { createNativeShareFeedback, supportsNativePageShare } from '@/lib/native-share';
import './action-feedback.css';

const mobileShareInput = '(max-width: 760px) and (pointer: coarse) and (hover: none)';
function canUseNativeShare() {
  return supportsNativePageShare({
    secure: window.isSecureContext,
    mobileInput: window.matchMedia(mobileShareInput).matches,
    touchPoints: navigator.maxTouchPoints,
    touchEvents: 'ontouchstart' in window,
    shareAvailable: typeof navigator.share === 'function',
  });
}

export function ShareButton() {
  const [copyFeedback] = useState(() => {
    const feedback = createCopyFeedback(async value => {
      try {
        await navigator.clipboard.writeText(value);
      } finally {
        // Query-only navigation can finish before a pathname effect runs.
        if (location.href !== value) feedback.reset();
      }
    });
    return feedback;
  });
  const clipboard = useSyncExternalStore(copyFeedback.subscribe, copyFeedback.getSnapshot, copyFeedback.getServerSnapshot);
  const resetCopy = copyFeedback.reset;
  const [feedback] = useState(() => createNativeShareFeedback(
    data => navigator.share(data),
    data => location.href === data.url,
  ));
  const native = useSyncExternalStore(feedback.subscribe, feedback.getSnapshot, feedback.getServerSnapshot);
  const [canShare, setCanShare] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const mobileInput = window.matchMedia(mobileShareInput);
    const update = () => setCanShare(canUseNativeShare());
    update();
    mobileInput.addEventListener('change', update);
    return () => mobileInput.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    feedback.reset();
    resetCopy();
    const reset = () => { feedback.reset(); resetCopy(); };
    window.addEventListener('hashchange', reset);
    window.addEventListener('popstate', reset);
    window.addEventListener('odyssey:guide-fragment-change', reset);
    return () => {
      window.removeEventListener('hashchange', reset);
      window.removeEventListener('popstate', reset);
      window.removeEventListener('odyssey:guide-fragment-change', reset);
      reset();
    };
  }, [pathname, feedback, resetCopy]);

  const pending = native.pending || clipboard.pending;
  const copied = clipboard.status === 'success';
  const failedShare = native.status === 'error';
  const copyLabel = clipboard.pending ? '복사 중…' : copied ? '복사 완료' : '주소 복사';
  const message = clipboard.pending ? '페이지 주소를 복사하고 있어요.'
    : copied ? '이 페이지 주소를 복사했습니다.'
    : clipboard.status === 'error' ? '주소를 선택해 복사해 주세요.'
    : native.status === 'pending' ? '기기의 공유 창을 열고 있어요.'
    : failedShare ? '공유 창을 열지 못했습니다. 다시 시도하거나 주소를 복사해 주세요.'
    : native.status === 'shared' ? '공유 창에 페이지를 전달했습니다.' : '';

  function share() {
    if (pending) return;
    resetCopy();
    // Recheck within the gesture so resizing cannot leave an obsolete action.
    if (canUseNativeShare()) {
      void feedback.share({ title: document.title, url: location.href });
    } else {
      feedback.reset();
      void copyFeedback.copy(location.href);
    }
  }
  function copy() {
    if (pending) return;
    void copyFeedback.copy(location.href);
  }

  return <div className="share-control">
    <button type="button" className="button secondary small copy-feedback-button" data-copy-status={canShare ? 'idle' : clipboard.status} disabled={pending} aria-busy={pending} onClick={canShare ? share : copy}>
      <span className="copy-feedback-icon">{!canShare && copied ? <Check size={16} aria-hidden="true" /> : canShare ? <Share2 size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}</span>
      {canShare ? native.pending ? '공유 중…' : '공유하기' : copyLabel}
    </button>
    {canShare && failedShare && <button type="button" className="button secondary small copy-feedback-button" data-copy-status={clipboard.status} disabled={pending} aria-busy={clipboard.pending} onClick={copy}><span className="copy-feedback-icon">{copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}</span>{copyLabel}</button>}
    <span role="status" aria-live="polite" aria-atomic="true">{message}</span>
    {clipboard.status === 'error' && <input aria-label="복사할 페이지 주소" readOnly value={clipboard.value} onFocus={event => event.currentTarget.select()} />}
  </div>;
}
