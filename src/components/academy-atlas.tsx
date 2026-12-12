'use client';

import { Check } from 'lucide-react';
import Link from '@/i18n/document-link';
import { lessons } from '@/data/academy';
import type { SiteLocale } from '@/i18n/locales';
import { learningPathLabels } from '@/i18n/learning-path-labels';
import { getTopicLearningPath } from '@/lib/learning-path-context';
import { academyResultHref } from '@/lib/academy-return';
import { selectHomeAcademyContinuation } from '@/lib/academy-resume';
import { LearningBook, bookStop } from '@/i18n/voyage/learning-book';
import { useReadingProgress } from './use-reading-progress';
import { useAcademyResume } from './use-academy-resume';
import { OseyPortraitImage } from './osey-feature-image';
import styles from '@/app/academy/page.module.css';

export function AcademyAtlas({ locale }: { locale: SiteLocale }) {
  const { readIds } = useReadingProgress();
  const { lastVisitedId, context } = useAcademyResume();
  const { path, selection } = selectHomeAcademyContinuation(lastVisitedId, readIds, context);
  const intro = learningPathLabels[locale].overview;
  return <div className={styles.atlas}>
    <div className="academy-brand-visual">
      <OseyPortraitImage sizes="(max-width: 760px) 100vw, 510px" />
      <LearningBook overhead stage={bookStop(path, selection.mode)} />
    </div>
    {path?.topic === 'overview' && <nav className={styles.route} data-intro-route aria-label={intro.path}>
      <span className={styles.stepLabel}>{intro.step(path.index + 1, path.total)}</span>
      <span className={styles.shortStep} aria-hidden="true">{path.index + 1}/{path.total}</span>
      <div>
        {getTopicLearningPath(path.topic).map((item, i) => {
          const lesson = lessons.find(value => value.id === item.id);
          if (item.kind !== 'lesson' || !lesson) return null;
          const read = readIds.some(id => id === lesson.id);
          const label = [intro.step(i + 1, path.total), lesson.title, read && '읽음'].filter(Boolean).join(' · ');
          return <Link key={lesson.id} href={academyResultHref(lesson.id, null, 'reading', path.topic)}
            prefetch={false} aria-current={path.index === i ? 'step' : undefined}
            data-route-stop={i + 1} data-read={read} aria-label={label} title={label}>
            <span>{read ? <Check size={16} aria-hidden="true" /> : i + 1}</span>
          </Link>;
        })}
      </div>
    </nav>}
  </div>;
}
