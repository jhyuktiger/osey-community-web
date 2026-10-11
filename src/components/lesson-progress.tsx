'use client';
import { Check, CheckCircle2 } from 'lucide-react';
import { useReadingProgress } from './use-reading-progress';
import './academy-progress.css';

export function LessonProgress({ id }: { id: string }) {
  const { readIds, storageAvailable, toggleRead } = useReadingProgress();
  const read = readIds.some(readId => readId === id);
  return <div className="reading-progress"><button className={`button ${read ? 'completed' : 'secondary'}`} type="button" aria-pressed={read} onClick={() => toggleRead(id)}>{read ? <CheckCircle2 size={18} aria-hidden="true" /> : <Check size={18} aria-hidden="true" />}{read ? '학습 내용 읽음' : '읽음으로 표시'}</button><p role="status">{storageAvailable ? '학습 체크는 이 기기에만 저장됩니다. 영상 시청 인증과는 별개입니다.' : '저장 공간을 사용할 수 없어 현재 화면에서만 체크가 유지됩니다.'}</p></div>;
}
