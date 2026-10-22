import { localePath, type SiteLocale } from './locales.ts';

export const learningTopicIds = ['overview', 'nodes', 'ods', 'staking', 'rewards', 'oneai'] as const;
export type LearningTopic = typeof learningTopicIds[number];
export type LearningContentTitle = { id: string; title: string };
type LearningReference = { kind: 'lesson' | 'guide'; id: string };
export type TopicLearningLink = LearningReference & { title: string; href: string };

// Canonical IDs remain independent of translated titles and the order of content.
const topicPaths: Record<LearningTopic, readonly LearningReference[]> = {
  overview: [{ kind: 'lesson', id: '01' }, { kind: 'guide', id: 'botchain-carypact' }, { kind: 'guide', id: 'project-overview' }],
  nodes: [{ kind: 'lesson', id: '05' }, { kind: 'guide', id: 'node-basics' }, { kind: 'guide', id: 'node-conditions' }],
  ods: [{ kind: 'lesson', id: '03' }, { kind: 'guide', id: 'issuance-supply' }, { kind: 'guide', id: 'computing-power' }],
  staking: [{ kind: 'lesson', id: '04' }, { kind: 'guide', id: 'staking-terms' }, { kind: 'guide', id: 'staking-howto' }],
  rewards: [{ kind: 'lesson', id: '06' }, { kind: 'guide', id: 'vip-rewards' }, { kind: 'guide', id: 'reward-weights' }],
  oneai: [{ kind: 'lesson', id: '02' }, { kind: 'guide', id: 'oneai-overview' }, { kind: 'guide', id: 'signup-guide' }],
};

export function getTopicLearningPath(topic: string): readonly LearningReference[] {
  return topicPaths[learningTopicIds.find(id => id === topic) ?? 'overview'];
}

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
    return [{ ...reference, title: content.title, href: localePath(path, locale) }];
  });
}
