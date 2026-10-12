'use client';
import { Check, Share2 } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { useCopyFeedback } from './use-copy-feedback';
import './action-feedback.css';
export function ShareButton() {
  const { status, pending, value, copy, reset } = useCopyFeedback();
  const pathname = usePathname();
  useEffect(() => { reset(); }, [pathname, reset]);
  const copied = status === 'success';
  const message = pending ? '페이지 주소를 복사하고 있어요.' : copied ? '이 페이지 주소를 복사했습니다.' : status === 'error' ? '주소를 선택해 복사해 주세요.' : '';
  return <div className="share-control"><button type="button" className="button secondary small copy-feedback-button" data-copy-status={status} disabled={pending} aria-busy={pending} onClick={() => copy(location.href)}><span className="copy-feedback-icon">{copied ? <Check size={16} aria-hidden="true" /> : <Share2 size={16} aria-hidden="true" />}</span>{pending ? '복사 중…' : copied ? '복사 완료' : '페이지 공유'}</button><span role="status" aria-live="polite" aria-atomic="true">{message}</span>{status === 'error' && <input aria-label="복사할 페이지 주소" readOnly value={value} onFocus={event => event.currentTarget.select()} />}</div>;
}
