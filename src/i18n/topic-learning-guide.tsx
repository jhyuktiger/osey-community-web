'use client';

import { Suspense, useId } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import type { SiteLocale } from './locales';
import { getLearningTopicFromUrl, getTopicLearningLinks, learningTopicIds, learningTopicSelectionHref, type LearningContentTitle, type LearningTopic } from './topic-learning';
import { topicLearningLabels } from './topic-learning-labels';
import { externalHistoryData } from '../lib/history-state';
import styles from './topic-learning-guide.module.css';

type Props = {
  locale: SiteLocale;
  lessons: readonly LearningContentTitle[];
  guides: readonly LearningContentTitle[];
};

export function TopicLearningGuide(props: Props) {
  return <Suspense fallback={<TopicLearningGuideView {...props} topic="overview" />}>
    <TopicLearningGuideState {...props} />
  </Suspense>;
}

function TopicLearningGuideState(props: Props) {
  const pathname = usePathname();
  const search = useSearchParams();
  const topic = getLearningTopicFromUrl(`${pathname}?${search.toString()}`) ?? 'overview';
  return <TopicLearningGuideView {...props} topic={topic} />;
}

function selectTopic(topic: LearningTopic) {
  const current = location.pathname + location.search + location.hash;
  const href = learningTopicSelectionHref(current, topic);
  if (href && href !== current) window.history.pushState(externalHistoryData(window.history.state), '', href);
}

function TopicLearningGuideView({ locale, lessons, guides, topic }: Props & { topic: LearningTopic }) {
  const instanceId = useId();
  const titleId = `${instanceId}-title`;
  const resultsId = `${instanceId}-results`;
  const labels = topicLearningLabels[locale];
  const selected = labels.topics[topic];
  const links = getTopicLearningLinks(topic, lessons, guides, locale);

  return <section className={styles.section} aria-labelledby={titleId} lang={locale}>
    <div className={styles.intro}>
      <p className="eyebrow">{labels.eyebrow}</p>
      <h2 id={titleId}>{labels.title}</h2>
      <p>{labels.introduction}</p>
    </div>
    <div className={styles.choices} role="group" aria-label={labels.choose}>
      {learningTopicIds.map(id => <button key={id} type="button" aria-pressed={topic === id} aria-controls={resultsId} data-learning-topic={id} onClick={() => selectTopic(id)}>{labels.topics[id].label}</button>)}
    </div>
    <div id={resultsId} className={styles.results}>
      <div className={styles.reading}>
        <p className={styles.description}>{selected.description}</p>
        <h3>{labels.recommendations}</h3>
        <p className="sr-only" role="status">{selected.label} · {labels.recommendations}</p>
        {links.length ? <ol className={styles.links}>{links.map((link, index) => <li key={link.href}>
          <Link href={link.href} data-learning-recommendation={`${topic}:${link.kind}:${link.id}`}>
            <span className={styles.index} aria-hidden="true">0{index + 1}</span>
            <span className={styles.linkText}><span className={styles.kind}>{link.kind === 'lesson' ? labels.lesson : labels.guide}</span><strong>{link.title}</strong></span>
            <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
        </li>)}</ol> : <p>{labels.empty}</p>}
      </div>
      <aside className={styles.checklist} aria-labelledby={`${instanceId}-checks`}>
        <h3 id={`${instanceId}-checks`}>{labels.checklist}</h3>
        <ul>{selected.checks.map(check => <li key={check}>{check}</li>)}</ul>
      </aside>
    </div>
  </section>;
}
