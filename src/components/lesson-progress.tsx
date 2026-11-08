'use client';
import { useState } from 'react';
import { ArrowRight, Check, CheckCircle2 } from 'lucide-react';
import { lessons } from '@/data/academy';
import { AcademyLessonLink } from './academy-lesson-link';
import { AcademyReturnLink } from './academy-return-link';
import { useReadingProgress } from './use-reading-progress';
import { selectNextUnreadLesson } from '@/lib/academy-resume';
import { LearningPathCompletion } from '@/i18n/learning-path-navigation';
import type { SiteLocale } from '@/i18n/locales';
import type { LearningContentTitle } from '@/i18n/topic-learning';
import './academy-progress.css';

type Props = { id: string; locale: SiteLocale; lessons: readonly LearningContentTitle[]; guides: readonly LearningContentTitle[] };

export function LessonProgress({ id, locale, lessons: lessonTitles, guides: guideTitles }: Props) {
  const { readIds, storageAvailable, toggleRead } = useReadingProgress();
  const [markedId, setMarkedId] = useState<string | null>(null);
  const read = readIds.some(readId => readId === id);
  const nextId = selectNextUnreadLesson(id, readIds);
  const next = lessons.find(lesson => lesson.id === nextId);
  return <div className="reading-progress">
    <button className={`button ${read ? 'completed' : 'secondary'}`} type="button" aria-pressed={read} onClick={() => {
      setMarkedId(read ? null : id);
      toggleRead(id);
    }}>{read ? <CheckCircle2 size={18} aria-hidden="true" /> : <Check size={18} aria-hidden="true" />}{read ? '읽음 표시 취소' : '읽음으로 표시'}</button>
    {read && <div className={`lesson-next-step${markedId === id ? ' lesson-next-step-enter' : ''}`} role="status">
      <LearningPathCompletion kind="lesson" id={id} locale={locale} lessons={lessonTitles} guides={guideTitles} fallback={next ? <><p>다음 미완료 학습 · {next.id}</p><AcademyLessonLink intent="reading" id={next.id}><strong>{next.title}</strong><ArrowRight size={18} aria-hidden="true" /></AcademyLessonLink></> : <>
        <p>{readIds.length === lessons.length ? '8편의 학습 요약을 모두 읽음으로 표시했어요.' : `마지막 이야기를 읽음으로 표시했어요. 현재 ${readIds.length}/8편 읽음.`}</p>
        <AcademyReturnLink><strong>학습 목록에서 체크 확인하기</strong><ArrowRight size={18} aria-hidden="true" /></AcademyReturnLink>
      </>} />
    </div>}
    <p role="status">{storageAvailable ? '학습 체크는 이 기기에만 저장됩니다. 영상 시청 인증과는 별개입니다.' : '저장 공간을 사용할 수 없어 현재 화면에서만 체크가 유지됩니다.'}</p>
  </div>;
}
