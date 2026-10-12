'use client';

import { useEffect } from 'react';
import { useAcademyResume } from './use-academy-resume';

export function LessonVisit({ id }: { id: string }) {
  const { recordVisit } = useAcademyResume();
  useEffect(() => { recordVisit(id); }, [id, recordVisit]);
  return null;
}
