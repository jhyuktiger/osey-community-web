'use client';

import { Suspense } from 'react';
import Link from '@/i18n/document-link';
import { ArrowRight } from 'lucide-react';
import { getAcademyReadingContinuation } from '@/lib/academy-lesson-navigation';
import { learningPathLabels } from '@/i18n/learning-path-labels';
import { topicLearningLabels } from '@/i18n/topic-learning-labels';
import { academyMarkNextLabels } from '@/i18n/academy-mark-next';
import type { SiteLocale } from '@/i18n/locales';
import type { LearningContentTitle } from '@/i18n/topic-learning';
import { AcademyLessonLink } from './academy-lesson-link';
import { useAcademyLessonNavigation } from './use-academy-lesson-navigation';
import { useReadingProgress } from './use-reading-progress';
import styles from './academy-reading-continuation.module.css';

type Props = { id: string; locale: SiteLocale; lessons: readonly LearningContentTitle[]; guides: readonly LearningContentTitle[] };

/** A compact reading action before sources and checks; the full footer stays at the end. */
export function AcademyReadingContinuation(props: Props) {
  return <Suspense fallback={null}><ReadingContinuation {...props} /></Suspense>;
}

function ReadingContinuation(props: Props) {
  const navigation = useAcademyLessonNavigation(props.id);
  const { readIds, storageAvailable, markRead } = useReadingProgress();
  const continuation = getAcademyReadingContinuation(props.id, navigation, navigation.learningPath, props.locale);
  if (!continuation) return null;
  const labels = learningPathLabels[props.locale];
  const sequenceLabels = continuation.topic === 'overview' ? labels.overview : labels;
  const next = continuation.next;
  const topicLabels = topicLearningLabels[props.locale];
  const actions = academyMarkNextLabels[props.locale];
  const read = readIds.some(id => id === props.id);
  const title = next ? (next.kind === 'lesson' ? props.lessons : props.guides).find(item => item.id === next.id)?.title ?? (next.kind === 'lesson' ? topicLabels.lesson : topicLabels.guide) : '';
  const destinationTitle = next ? title : continuation.topic ? sequenceLabels.finish : labels.overview.finish;
  const action = read ? (next ? sequenceLabels.next : null) : (next ? actions.next : actions.finish);
  const content = <><span className={styles.copy}>{action && <span className={styles.direction}>{action}</span>}<strong>{destinationTitle}</strong></span><ArrowRight size={18} aria-hidden="true" /></>;
  const markCurrentRead = read ? undefined : () => markRead(props.id);
  const href = next?.href ?? continuation.finishHref;
  return <div className={styles.continuation} data-academy-reading-continuation={continuation.topic ?? 'default'}>
    {next && !continuation.topic ? <AcademyLessonLink id={next.id} intent="reading" className={styles.link} onNavigate={markCurrentRead}>{content}</AcademyLessonLink>
      : <Link href={href} className={styles.link} data-academy-reading-finish={!next || undefined} onNavigate={markCurrentRead}>{content}</Link>}
    {!read && (next && !continuation.topic
      ? <AcademyLessonLink id={next.id} intent="reading" className={styles.skip}>{actions.skip}</AcademyLessonLink>
      : <Link href={href} className={styles.skip}>{actions.skip}</Link>)}
    {!storageAvailable && <p className={styles.note} role="status">{actions.sessionOnly}</p>}
  </div>;
}
