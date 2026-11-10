import { ArrowRight } from 'lucide-react';
import { bitcoinLessons } from '@/data/bitcoin-academy';
import { bitcoinTopicBasics } from '@/data/bitcoin-lesson-connections';
import type { SiteLocale } from '@/i18n/locales';
import { BitcoinTopicBasicLink } from './bitcoin-topic-basic-links';
import styles from './bitcoin-study.module.css';

/** Use as the topic return's fallback; a real basic origin owns its return. */
export function BitcoinTopicBasics({ topicSlug, locale }: { topicSlug: string; locale: SiteLocale }) {
  if (!Object.hasOwn(bitcoinTopicBasics, topicSlug)) return null;
  const lessons = bitcoinTopicBasics[topicSlug].flatMap(id => bitcoinLessons.find(lesson => lesson.id === id) ?? []);
  if (!lessons.length) return null;

  return <section className={styles.related} data-bitcoin-topic-basics={topicSlug} aria-labelledby="topic-basics-title">
    <h2 id="topic-basics-title">먼저 읽으면 좋은 기초</h2>
    {lessons.map(lesson => <BitcoinTopicBasicLink key={lesson.id} locale={locale} topicSlug={topicSlug} lessonSlug={lesson.slug}>
      {lesson.title}<ArrowRight size={17} aria-hidden="true" />
    </BitcoinTopicBasicLink>)}
  </section>;
}
