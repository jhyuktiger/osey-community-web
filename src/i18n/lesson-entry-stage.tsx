'use client';

import { Suspense, type ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { getLearningPathContext } from '../lib/learning-path-context';
import { learningPathLabels } from './learning-path-labels';
import type { SiteLocale } from './locales';
import styles from './lesson-entry-stage.module.css';

type Props = { id: string; locale: SiteLocale; children: ReactNode };

/** Keep the original labeled guide identity available before URL state resolves. */
export function LessonEntryStage(props: Props) {
  return <Suspense fallback={<p className="eyebrow">{props.children}</p>}><EntryStage {...props} /></Suspense>;
}

function EntryStage({ id, locale, children }: Props) {
  const pathname = usePathname();
  const search = useSearchParams();
  const context = getLearningPathContext(`${pathname}?${search.toString()}`, 'lesson', id, locale);
  if (context?.topic !== 'overview') return <p className="eyebrow">{children}</p>;
  return <>
    <p className={`eyebrow ${styles.stage}`} data-lesson-entry-stage="overview" data-lesson-entry-step={context.index + 1} data-lesson-entry-total={context.total}>{learningPathLabels[locale].overview.step(context.index + 1, context.total)}</p>
    <p className={styles.identity} data-lesson-library-identity>{children}</p>
  </>;
}
