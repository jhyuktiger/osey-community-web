'use client';

import { Suspense, type ReactNode } from 'react';
import Link from '@/i18n/document-link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { getLearningPathContext, type LearningPathStep, type LearningReference, type LearningTopic } from '../lib/learning-path-context';
import type { LearningContentTitle } from './topic-learning';
import { localePath, type SiteLocale } from './locales';
import { learningPathLabels } from './learning-path-labels';
import { topicLearningLabels } from './topic-learning-labels';
import styles from './learning-path-navigation.module.css';

type ContextProps = { kind: LearningReference['kind']; id: string };
type LocalizedContextProps = ContextProps & { locale: SiteLocale };

function useLearningPath({ kind, id, locale }: ContextProps & { locale?: SiteLocale }) {
  const pathname = usePathname();
  const search = useSearchParams();
  return getLearningPathContext(`${pathname}?${search.toString()}`, kind, id, locale);
}

export function LearningPathReturn(props: LocalizedContextProps & { fallback: ReactNode }) {
  return <Suspense fallback={props.fallback}><ContextReturn {...props} /></Suspense>;
}

function ContextReturn(props: LocalizedContextProps & { fallback: ReactNode }) {
  const context = useLearningPath(props);
  if (!context) return props.fallback;
  const labels = learningPathLabels[props.locale];
  return <Link href={context.returnHref} className={`text-link back-link ${styles.returnLink}`} data-learning-path-return={context.topic}>
    <ArrowLeft size={17} aria-hidden="true" />
    <span>{topicLearningLabels[props.locale].topics[context.topic].label} · {labels.returnToPath}</span>
  </Link>;
}

type DefaultSequenceProps = ContextProps & { topic?: LearningTopic; children: ReactNode };

export function DefaultLearningSequence(props: DefaultSequenceProps) {
  return <Suspense fallback={props.children}><DefaultSequence {...props} /></Suspense>;
}

function DefaultSequence(props: DefaultSequenceProps) {
  const context = useLearningPath(props);
  return context && (!props.topic || context.topic === props.topic) ? null : props.children;
}

type NavigationProps = LocalizedContextProps & {
  lessons: readonly LearningContentTitle[];
  guides: readonly LearningContentTitle[];
};

export function LearningPathCompletion(props: NavigationProps & { fallback: ReactNode }) {
  return <Suspense fallback={props.fallback}><ContextCompletion {...props} /></Suspense>;
}

function ContextCompletion(props: NavigationProps & { fallback: ReactNode }) {
  const context = useLearningPath(props);
  if (!context) return props.fallback;
  const labels = learningPathLabels[props.locale];
  const sequenceLabels = context.topic === 'overview' ? labels.overview : labels;
  if (!context.next) return <Link href={context.finishHref} data-learning-path-completion={context.topic}>
    <strong>{sequenceLabels.finish}</strong><ArrowRight size={18} aria-hidden="true" />
  </Link>;
  const next = context.next;
  const topicLabels = topicLearningLabels[props.locale];
  const title = (next.kind === 'lesson' ? props.lessons : props.guides).find(item => item.id === next.id)?.title ?? (next.kind === 'lesson' ? topicLabels.lesson : topicLabels.guide);
  return <><p>{sequenceLabels.next}</p><Link href={next.href} data-learning-path-completion={context.topic}>
    <strong>{title}</strong><ArrowRight size={18} aria-hidden="true" />
  </Link></>;
}

export function LearningPathNavigation(props: NavigationProps) {
  return <Suspense fallback={null}><ContextNavigation {...props} /></Suspense>;
}

function ContextNavigation(props: NavigationProps) {
  const context = useLearningPath(props);
  if (!context) return null;
  const labels = learningPathLabels[props.locale];
  const sequenceLabels = context.topic === 'overview' ? labels.overview : labels;
  const topicLabels = topicLearningLabels[props.locale];
  const title = (step: LearningPathStep) => (step.kind === 'lesson' ? props.lessons : props.guides).find(item => item.id === step.id)?.title ?? (step.kind === 'lesson' ? topicLabels.lesson : topicLabels.guide);
  return <nav className={`${styles.navigation}${context.topic === 'overview' ? ` ${styles.beginner}` : ''}`} aria-label={labels.navigation} data-learning-path={context.topic}>
    <div className={styles.heading}>
      <p>{context.topic !== 'overview' && <>{topicLabels.topics[context.topic].label}<span aria-hidden="true"> · </span></>}{sequenceLabels.path}</p>
      <span className={styles.progress}>{sequenceLabels.step(context.index + 1, context.total)}</span>
    </div>
    <div className={styles.steps}>
      {context.previous && <Link href={context.previous.href} className={styles.step} data-learning-path-previous>
        <ArrowLeft size={18} aria-hidden="true" /><span><span className={styles.direction}>{sequenceLabels.previous}</span><strong>{title(context.previous)}</strong></span>
      </Link>}
      {context.next ? <Link href={context.next.href} className={`${styles.step} ${styles.next}`} data-learning-path-next>
        <span><span className={styles.direction}>{sequenceLabels.next}</span><strong>{title(context.next)}</strong></span><ArrowRight size={18} aria-hidden="true" />
      </Link> : <div className={styles.terminal} data-learning-path-terminal>
        <p>{sequenceLabels.terminal}</p>
        <div className={styles.terminalActions}>
          <Link href={context.finishHref} className={context.topic === 'overview' ? 'button' : 'text-link'} data-learning-path-finish>{sequenceLabels.finish}<ArrowRight size={17} aria-hidden="true" /></Link>
          {context.topic === 'overview' && <Link href={`${localePath('/academy', props.locale)}#curriculum-title`} className="text-link" data-learning-path-more>{labels.overview.more}<ArrowRight size={17} aria-hidden="true" /></Link>}
        </div>
      </div>}
    </div>
  </nav>;
}
