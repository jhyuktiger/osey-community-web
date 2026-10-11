'use client';
import { Check, CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
const key = 'odyssey-osey-reading-progress-v1';
export function LessonProgress({ id }: { id: string }) {
  const [read, setRead] = useState(false);
  const [storageAvailable, setStorageAvailable] = useState(true);
  useEffect(() => { try { const value: unknown = JSON.parse(localStorage.getItem(key) || '[]'); setRead(Array.isArray(value) && value.includes(id)); } catch { setStorageAvailable(false); } }, [id]);
  function toggle() {
    const next = !read;
    setRead(next);
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(key) || '[]');
      const ids = Array.isArray(raw) ? raw.filter(value => typeof value === 'string' && /^(0[1-8])$/.test(value)) : [];
      localStorage.setItem(key, JSON.stringify(next ? Array.from(new Set([...ids, id])) : ids.filter(value => value !== id)));
    } catch { setStorageAvailable(false); }
  }
  return <div className="reading-progress"><button className={`button ${read ? 'completed' : 'secondary'}`} type="button" aria-pressed={read} onClick={toggle}>{read ? <CheckCircle2 size={18} aria-hidden="true" /> : <Check size={18} aria-hidden="true" />}{read ? '학습 내용 읽음' : '읽음으로 표시'}</button><p role="status">{storageAvailable ? '학습 체크는 이 기기에만 저장됩니다. 영상 시청 인증과는 별개입니다.' : '저장 공간을 사용할 수 없어 현재 화면에서만 체크가 유지됩니다.'}</p></div>;
}
