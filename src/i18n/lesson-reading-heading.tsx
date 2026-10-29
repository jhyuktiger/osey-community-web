'use client';

import { Suspense, type ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { getLearningPathContext } from '../lib/learning-path-context';
import { learningPathLabels } from './learning-path-labels';
import type { SiteLocale } from './locales';
import { topicLearningLabels } from './topic-learning-labels';
import styles from './summary-jump.module.css';

type HeadingProps = { id: string; title: string; locale: SiteLocale; children?: ReactNode };

/** Only the short stage label suspends: the hash/focus target and topic are SSR. */
export function LessonReadingHeading(props: HeadingProps) {
  return <header className={`${styles.target} ${styles.heading}`} id="lesson-summary" tabIndex={-1} aria-labelledby="lesson-summary-title" data-reading-heading>
    <p className={styles.stage}>
      <Suspense fallback={topicLearningLabels[props.locale].lesson}><ReadingStage {...props} /></Suspense>
    </p>
    <h2 id="lesson-summary-title">{props.title}</h2>
    {props.children}
  </header>;
}

function ReadingStage({ id, locale }: HeadingProps) {
  const pathname = usePathname();
  const search = useSearchParams();
  const context = getLearningPathContext(`${pathname}?${search.toString()}`, 'lesson', id, locale);
  if (!context) return topicLearningLabels[locale].lesson;
  const labels = learningPathLabels[locale];
  if (context.topic === 'overview') return <span data-reading-stage="overview" data-reading-step={context.index + 1} data-reading-total={context.total}>{labels.overview.step(context.index + 1, context.total)}</span>;
  const topic = topicLearningLabels[locale].topics[context.topic].label;
  return <span data-reading-stage={context.topic} data-reading-step={context.index + 1} data-reading-total={context.total}>{topic}<span aria-hidden="true"> · </span>{labels.step(context.index + 1, context.total)}</span>;
}
