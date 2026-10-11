'use client';
import { Share2 } from 'lucide-react';
import { useState } from 'react';
export function ShareButton() {
  const [message, setMessage] = useState('');
  const [manual, setManual] = useState('');
  async function share() {
    const url = location.href;
    try { await navigator.clipboard.writeText(url); setMessage('이 페이지 주소를 복사했습니다.'); }
    catch { setManual(url); setMessage('주소를 선택해 복사해 주세요.'); }
  }
  return <div className="share-control"><button className="button secondary small" onClick={share}><Share2 size={16} aria-hidden="true" />페이지 공유</button><span role="status">{message}</span>{manual && <input aria-label="복사할 페이지 주소" readOnly value={manual} onFocus={event => event.currentTarget.select()} />}</div>;
}
