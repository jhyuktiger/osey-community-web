'use client';

import { Suspense } from 'react';
import Link from '@/i18n/document-link';
import { ArrowRight } from 'lucide-react';
import { getAcademyReadingContinuation } from '@/lib/academy-lesson-navigation';
import { learningPathLabels } from '@/i18n/learning-path-labels';
import { topicLearningLabels } from '@/i18n/topic-learning-labels';
import type { SiteLocale } from '@/i18n/locales';
import type { LearningContentTitle } from '@/i18n/topic-learning';
import { AcademyLessonLink } from './academy-lesson-link';
import { useAcademyLessonNavigation } from './use-academy-lesson-navigation';
import styles from './academy-reading-continuation.module.css';

type Props = { id: string; locale: SiteLocale; lessons: readonly LearningContentTitle[]; guides: readonly LearningContentTitle[] };

/** A compact reading action before sources and checks; the full footer stays at the end. */
export function AcademyReadingContinuation(props: Props) {
  return <Suspense fallback={null}><ReadingContinuation {...props} /></Suspense>;
}

function ReadingContinuation(props: Props) {
  const navigation = useAcademyLessonNavigation(props.id);
  const continuation = getAcademyReadingContinuation(props.id, navigation, navigation.learningPath, props.locale);
  if (!continuation) return null;
  const labels = learningPathLabels[props.locale];
  const sequenceLabels = continuation.topic === 'overview' ? labels.overview : labels;
  const next = continuation.next;
  const topicLabels = topicLearningLabels[props.locale];
  const title = next ? (next.kind === 'lesson' ? props.lessons : props.guides).find(item => item.id === next.id)?.title ?? (next.kind === 'lesson' ? topicLabels.lesson : topicLabels.guide) : '';
  const content = <><strong>{title}</strong><ArrowRight size={18} aria-hidden="true" /></>;
  return <div className={styles.continuation} data-academy-reading-continuation={continuation.topic ?? 'default'}>
    {next ? <>
      <span className={styles.direction}>{sequenceLabels.next}</span>
      {continuation.topic ? <Link href={next.href} className={styles.link}>{content}</Link> : <AcademyLessonLink id={next.id} intent="reading" className={styles.link}>{content}</AcademyLessonLink>}
    </> : <Link href={continuation.finishHref} className={styles.link} data-academy-reading-finish>
      <strong>{continuation.topic ? sequenceLabels.finish : labels.overview.finish}</strong><ArrowRight size={18} aria-hidden="true" />
    </Link>}
  </div>;
}
