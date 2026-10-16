import { ViewTransition, type ReactNode } from 'react';

// Pilot the first two stories and the curriculum's final story.
export const academySharedLessonIds = new Set(['01', '02', '08']);

/** Only the matching lesson's number and title participate in route continuity. */
export function AcademyLessonIdentity({ id, part, children }: { id: string; part: 'number' | 'title'; children: ReactNode }) {
  if (!academySharedLessonIds.has(id)) return children;
  return <ViewTransition name={`academy-${part}-${id}`} share="academy-lesson-share" default="none">{children}</ViewTransition>;
}
