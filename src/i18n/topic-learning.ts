import { localePath, type SiteLocale } from './locales.ts';
import { getTopicLearningPath, topicLearningContentHref, type LearningReference } from '../lib/learning-path-context.ts';

export { learningTopicIds, getTopicLearningPath, getLearningPathContext, getLearningTopicForContent, getLearningTopicFromUrl, learningTopicSelectionHref } from '../lib/learning-path-context.ts';
export type { LearningTopic } from '../lib/learning-path-context.ts';
export type LearningContentTitle = { id: string; title: string };
export type TopicLearningLink = LearningReference & { title: string; href: string };

export function getTopicLearningLinks(
  topic: string,
  lessons: readonly LearningContentTitle[],
  guides: readonly LearningContentTitle[],
  locale: SiteLocale,
): TopicLearningLink[] {
  return getTopicLearningPath(topic).flatMap(reference => {
    const content = (reference.kind === 'lesson' ? lessons : guides).find(item => item.id === reference.id);
    if (!content) return [];
    const path = reference.kind === 'lesson' ? `/academy/${reference.id}` : `/guides/${reference.id}`;
    return [{ ...reference, title: content.title, href: topicLearningContentHref(topic, reference, locale) ?? localePath(path, locale) }];
  });
}
