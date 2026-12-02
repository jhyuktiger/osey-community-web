'use client';

import Link from '@/i18n/document-link';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { lessons } from '@/data/academy';
import { homeLearningActionLabels } from '@/i18n/home-learning-actions';
import { learningPathLabels } from '@/i18n/learning-path-labels';
import type { SiteLocale } from '@/i18n/locales';
import { selectHomeAcademyContinuation } from '@/lib/academy-resume';
import { useAcademyResume } from './use-academy-resume';
import { useReadingProgress } from './use-reading-progress';
import styles from '@/app/page.module.css';

export function HomeLearningActions({ locale, guideTitles }: { locale: SiteLocale; guideTitles: readonly { id: string; title: string }[] }) {
  const { lastVisitedId, context } = useAcademyResume();
  const { readIds } = useReadingProgress();
  const target = selectHomeAcademyContinuation(lastVisitedId, readIds, context);
  const text = homeLearningActionLabels[locale];
  const mode = target.selection.mode;
  const action = target.kind === 'checklist' ? text.checklist
    : target.kind === 'library' ? text.library
    : mode === 'start' ? text.start : mode === 'next' ? text.next : text.resume;
  const title = target.kind === 'lesson' ? lessons.find(lesson => lesson.id === target.id)?.title
    : target.kind === 'guide' ? guideTitles.find(guide => guide.id === target.id)?.title : null;
  const position = target.path?.topic === 'overview'
    ? learningPathLabels[locale].overview.step(target.path.index + 1, target.path.total)
    : target.path ? learningPathLabels[locale].step(target.path.index + 1, target.path.total) : null;

  return <>
    <div className="hero-actions">
      <Link className="button" href={target.href} data-home-primary-learning data-home-primary-kind={target.kind} data-home-primary-mode={mode}>
        {action}<ArrowRight size={18} aria-hidden="true" />
      </Link>
      <a className="text-link" href="#home-learning">{text.courses}<ArrowDown size={18} aria-hidden="true" /></a>
    </div>
    {mode !== 'start' && title && <p className={styles.primaryContext} data-home-primary-context>
      {position && <span>{position} · </span>}{title}
    </p>}
  </>;
}
