'use client';

import { useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { ACADEMY_FRAGMENT_EVENT, getAcademyLessonNavigation } from '@/lib/academy-lesson-navigation';
import { getLearningPathContext } from '@/i18n/topic-learning';

/** Native hashes and browser history can change without a Next route render. */
export function useAcademyLessonNavigation(id: string) {
  const pathname = usePathname();
  const search = useSearchParams();
  const learningPath = getLearningPathContext(`${pathname}?${search}`, 'lesson', id);
  const inLearningPath = Boolean(learningPath);
  const [state, setState] = useState(() => getAcademyLessonNavigation(id, '', false));

  useEffect(() => {
    const update = () => setState(previous => getAcademyLessonNavigation(id, window.location.hash, inLearningPath, previous.videoKey));
    update();
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    window.addEventListener(ACADEMY_FRAGMENT_EVENT, update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('popstate', update);
      window.removeEventListener(ACADEMY_FRAGMENT_EVENT, update);
    };
  }, [id, pathname, inLearningPath]);

  return { ...state, learningTopic: learningPath?.topic ?? null };
}
