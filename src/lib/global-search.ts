import { findQueryToken, matchesQuery, normalizeQuery, queryEpisodes, queryReadingOrder, searchableSections } from './search.ts';
import { getPublishedLessons, getPublishedVideos } from './academy-videos.ts';
import type { Guide, GuideSection } from '../data/content';
import type { Lesson } from '../data/academy';
import { bitcoinCourseTitle, type BitcoinLesson, type BitcoinResource } from '../data/bitcoin-academy.ts';
import type { BitcoinStudyGuide } from '../data/bitcoin-study.ts';
import { beginnerLearningSummaries } from '../data/beginner-learning-summary.ts';
import { nodeLearningSummary } from '../data/node-learning-summary.ts';
import { glossary } from '../data/glossary.ts';
import { helpVideos, siteHelpVideoSeries } from '../data/site-help-videos.ts';
import { questionSearchTopic, relatedSearchTopics, searchTopicIds, withLegacySearchKeywords } from '../i18n/search-intents.ts';
import { withStockfiGuideAliases } from '../data/stockfi.ts';
import { readingUpdateSearchText } from './academy-search.ts';
import { isOseyGameHref, oseyGameLocale, oseyGameSearchEntry } from '../i18n/osey-game.ts';
import { moonlightHref, moonlightPageId, moonlightSearchEntry } from '../i18n/moonlight-search.ts';
import { dubaiSummitSearchContent } from '../i18n/dubai-summit.ts';
import { getSiteHelpCurrentGuide, siteHelpCurrentGuideLabels } from '../i18n/site-help-current-guide.ts';

export type SearchKind = '페이지' | '가이드' | 'Academy' | 'FAQ';
export type SearchResult = { id: string; kind: SearchKind; title: string; description: string; href: string; text: string; sources?: string[]; idAliases?: string[]; courseLabel?: string; bitcoinReadingOrder?: number; videoEpisode?: number; videoEpisodeLabel?: string; readingHref?: string; videoHref?: string };
type Faq = { id?: string; q: string; a: string; group: string; aliases?: string[]; legacyIds?: string[]; detail?: string; caution?: string; searchScope?: 'summary'; searchDescription?: string };

export function isStandaloneSearchResult(item: Pick<SearchResult, 'id' | 'href'>): boolean {
  return (item.id === 'page-game' && isOseyGameHref(item.href)) || (item.id === moonlightPageId && item.href === moonlightHref);
}

const pages: SearchResult[] = [
  { id: 'page-start', kind: '페이지', title: '처음 시작하기', description: '프로젝트 이해부터 참여 조건 확인까지, 순서별 시작 가이드', href: '/start', text: '처음 시작하기 신규 가입 참여 준비 시작 가이드' },
  { id: 'page-about', kind: '페이지', title: 'ODYSSEY 프로젝트 소개', description: 'BOT Chain · CaryPact · ODYSSEY · OneAI의 역할', href: '/about', text: withLegacySearchKeywords(['ODYSSEY 프로젝트 소개 BOT Chain CaryPact OneAI 생태계', 'ODYSSEY 자료는 AI 서비스와 교육·커뮤니티를 연결하는 사업 계획을 소개합니다.', 'OSEY는 이 자료를 쉽게 읽도록 돕는 커뮤니티 학습 사이트입니다. 공개된 기능과 발표자료의 계획, 확인이 필요한 이용 조건을 구분해 안내합니다.'].join(' '), 'page-about'), sources: ['ODYSSEY 자료는 AI 서비스와 교육·커뮤니티를 연결하는 사업 계획을 소개합니다.', 'OSEY는 이 자료를 쉽게 읽도록 돕는 커뮤니티 학습 사이트입니다. 공개된 기능과 발표자료의 계획, 확인이 필요한 이용 조건을 구분해 안내합니다.'] },
  { id: 'page-academy', kind: '페이지', title: 'OSEY Academy', description: '오세이와 함께 읽는 8편의 프로젝트 학습 시리즈', href: '/academy', text: 'OSEY Academy 오세이 교육 학습 영상 시리즈' },
  { id: 'page-nodes', kind: '페이지', title: '노드 알아보기', description: '4가지 노드의 참여 조건과 혜택 비교', href: '/nodes', text: '노드 비교 Explorer Warrior Sage Captain 참여 조건 혜택' },
  { id: 'page-staking', kind: '페이지', title: '스테이킹 이해하기', description: 'ODS 변경 안내 · 자유형, 360일, 540일, 720일', href: '/staking', text: 'ODS 스테이킹 자유형 M 360일 2.5M 540일 2.7M 720일 3M 기간 조건' },
  { id: 'page-guides', kind: '페이지', title: '자료·가이드', description: '주제별 가이드와 공식 링크를 찾기', href: '/guides', text: '자료 가이드 자료실 라이브러리 원문 문서 북마크 나중에 읽기' },
  { id: 'page-support', kind: '페이지', title: '도움말·문의', description: '자주 묻는 질문과 문의 준비', href: '/support', text: '도움말 자료 커뮤니티 지원 FAQ 자주 묻는 질문 문의 도움' },
  {
    id: 'page-site-help-videos', kind: '페이지', title: '사이트 이용 영상',
    description: siteHelpCurrentGuideLabels[oseyGameLocale('/search')].libraryDescription, href: '/support#site-help-videos',
    // Index the seven authored topics once, rather than each localized recording.
    // Retain familiar recording wording as discovery aliases, not source excerpts.
    text: ['사용법 7편을 선택한 언어의 영상으로 볼 수 있어요.', ...siteHelpVideoSeries.flatMap(kind => [helpVideos[kind].title, helpVideos[kind].description]), ...siteHelpVideoSeries.flatMap(kind => { const current = getSiteHelpCurrentGuide(kind, oseyGameLocale('/search')); return current ? [current.title, current.description, ...current.steps.flatMap(step => [step.title, step.description])] : []; })].join(' '),
    sources: siteHelpVideoSeries.flatMap(kind => { const current = getSiteHelpCurrentGuide(kind, oseyGameLocale('/search')); return current ? [current.title, current.description, ...current.steps.flatMap(step => [step.title, step.description])] : [helpVideos[kind].title, helpVideos[kind].description]; }),
  },
  { ...oseyGameSearchEntry(oseyGameLocale('/search')), kind: '페이지' },
  { ...moonlightSearchEntry(oseyGameLocale('/search')), kind: '페이지' },
];

function sectionSources(section: GuideSection): string[] {
  const table = section.table;
  return [section.title, section.text || '', ...(section.bullets || []), ...(table ? [
    table.caption || '',
    ...table.rows.map(row => [section.title, table.caption !== section.title ? table.caption || '' : '', ...row.flatMap((cell, i) => [table.headers[i] || '', cell])].filter(Boolean).join(' · ')),
  ] : [])].filter(Boolean);
}

function bitcoinSourceText(resource: BitcoinResource): string[] {
  return [resource.title, resource.publisher, resource.description];
}

function bitcoinSourceAliases(resource: BitcoinResource): string[] {
  return [...resource.title.matchAll(/\bBIP\s+(\d+)\b/gi)].map(match => `BIP${match[1]}`);
}

function bitcoinSearchIndex(lessons: readonly BitcoinLesson[], resources: readonly BitcoinResource[]): SearchResult[] {
  if (!lessons.length && !resources.length) return [];
  const resourceById = new Map(resources.map(resource => [resource.id, resource]));
  const title = '비트코인 기초 학습';
  const description = '돈과 신뢰부터 지갑과 거래까지, 순서대로 읽는 비트코인 기초 학습';
  return [
    { id: 'page-bitcoin', kind: '페이지', title, description, href: '/academy/bitcoin', text: [bitcoinCourseTitle, title, description].join(' ') },
    ...(resources.length ? [{
      id: 'page-bitcoin-resources', kind: '페이지' as const, title: '비트코인 원문 자료',
      description: '비트코인 학습에 사용한 공개 원문과 추가 읽을거리', href: '/academy/bitcoin/resources',
      text: [bitcoinCourseTitle, ...resources.flatMap(bitcoinSourceText), ...resources.flatMap(bitcoinSourceAliases)].join(' '), sources: resources.flatMap(bitcoinSourceText),
    }] : []),
    ...lessons.map((lesson, position) => {
      // A quiz distractor can be false by design. Search excerpts use only the
      // authored teaching text and public source descriptions, never quiz text.
      const sources = [lesson.summary, ...lesson.sections.flatMap(section => [
        section.heading, ...(section.steps?.map(step => `${step.title} ${step.description}`) ?? []), ...section.paragraphs,
      ]), lesson.example,
        ...lesson.sourceIds.flatMap(id => { const resource = resourceById.get(id); return resource ? bitcoinSourceText(resource) : []; }),
      ];
      const readingHref = `/academy/bitcoin/${lesson.slug}#bitcoin-summary`;
      return { id: lesson.id, kind: 'Academy' as const, title: lesson.title, description: lesson.summary,
        courseLabel: bitcoinCourseTitle, bitcoinReadingOrder: position + 1, href: readingHref, readingHref,
        text: [bitcoinCourseTitle, lesson.title, ...(lesson.aliases || []), ...sources].join(' '), sources,
      };
    }),
  ];
}

export function createSearchIndex(content: { guides: Guide[]; lessons: Lesson[]; faqs: Faq[]; bitcoinLessons?: readonly BitcoinLesson[]; bitcoinResources?: readonly BitcoinResource[]; bitcoinStudyGuides?: readonly BitcoinStudyGuide[] }): SearchResult[] {
  const published = new Set(getPublishedLessons(content.lessons));
  const summit = dubaiSummitSearchContent(oseyGameLocale('/search'));
  const bitcoinResourceById = new Map((content.bitcoinResources || []).map(resource => [resource.id, resource]));
  return [
    ...pages.map(page => page.id === 'page-about'
      ? { ...page, text: [page.text, summit.text].join(' '), sources: [...(page.sources || []), ...summit.sources] }
      : page.id === 'page-nodes' ? { ...page, text: [page.text, glossary.dao.definition, glossary.rights.definition].join(' '), sources: [glossary.dao.definition, glossary.rights.definition] } : page),
    ...content.guides.map(guide => {
      const sections = guide.searchScope === 'summary' ? [] : guide.sections;
      return { id: `guide-${guide.id}`, kind: '가이드' as const, title: guide.title, description: guide.desc, href: `/guides/${guide.id}`, text: withLegacySearchKeywords(withStockfiGuideAliases([guide.title, ...(guide.aliases || []), guide.desc, guide.lead, ...guide.tags, searchableSections(sections)].join(' '), guide.id), `guide-${guide.id}`), sources: [guide.lead, ...sections.flatMap(sectionSources)] };
    }),
    ...content.lessons.map(lesson => {
      const videoEpisode = published.has(lesson) ? lesson.videoEpisode : undefined;
      const readingHref = `/academy/${lesson.id}#lesson-summary`;
      const videoHref = videoEpisode ? `/academy/${lesson.id}#video-${String(videoEpisode).padStart(2, '0')}` : undefined;
      const summary = lesson.id === '05' ? nodeLearningSummary : beginnerLearningSummaries[lesson.id];
      const introduction = summary ? [summary.title, summary.answer, ...('roles' in summary ? summary.roles || [] : []), summary.example, summary.scope, ...('detailNotes' in summary ? summary.detailNotes || [] : []), ...(lesson.id === '05' ? [glossary.dao.definition, glossary.rights.definition] : [])].filter((text): text is string => typeof text === 'string' && text.length > 0) : [];
      return { id: `lesson-${lesson.id}`, kind: 'Academy' as const,
        title: videoEpisode ? lesson.videoTitle || lesson.title : lesson.title,
        description: videoEpisode ? `공개 영상 · 학습 가이드 ${lesson.id} · ${lesson.subtitle}` : `학습 가이드 ${lesson.id} · ${lesson.subtitle}`,
        href: videoHref || `/academy/${lesson.id}`, readingHref, videoHref, videoEpisode, videoEpisodeLabel: videoEpisode ? String(videoEpisode) : undefined,
        text: [lesson.title, lesson.subtitle, lesson.videoTitle || '', videoEpisode ? `EP.${videoEpisode}` : '', lesson.category, ...lesson.points, lesson.summary, ...introduction, ...(summary?.aliases || [])].join(' '),
        sources: [...introduction, ...(lesson.videoTitle ? [lesson.videoTitle] : []), ...lesson.points, lesson.summary],
      };
    }),
    // Later reading updates have their own destination and never inherit the
    // existing episode's title, video badge, or episode-number search token.
    ...content.lessons.flatMap(lesson => (lesson.readingUpdates || []).map(update => {
      const href = `/academy/${lesson.id}#${update.id}`;
      return { id: `lesson-${lesson.id}-${update.id}`, kind: 'Academy' as const,
        title: update.title, description: update.text, href, readingHref: href,
        text: readingUpdateSearchText(update), sources: [update.title, update.text],
      };
    })),
    ...getPublishedVideos(content.lessons).filter(video => video.key !== video.lessonId).map(video => {
      const lesson = content.lessons.find(item => item.id === video.lessonId)!;
      return { id: `video-${video.key}`, kind: 'Academy' as const, title: video.title,
        description: `공개 영상 · 학습 가이드 ${lesson.id} · ${lesson.subtitle}`,
        href: video.href, videoHref: video.href, videoEpisode: video.videoEpisode, videoEpisodeLabel: video.episodeLabel.replace(/^0+(?=\d)/, ''),
        text: [video.title, video.summary || '', lesson.category].join(' '),
        sources: [video.title, video.summary || ''],
      };
    }),
    ...content.faqs.map((faq, index) => {
      const id = faq.id || `faq-${index + 1}`;
      const description = faq.searchDescription ? `${faq.group} · ${faq.searchDescription}` : faq.group;
      const sources = faq.searchScope === 'summary' ? [faq.a] : [faq.a, faq.detail || '', faq.caution || ''].filter(Boolean);
      return { id, idAliases: faq.legacyIds, kind: 'FAQ' as const, title: faq.q, description, href: `/support#${id}`, text: withLegacySearchKeywords([faq.q, ...sources, faq.group, ...(faq.aliases || [])].join(' '), id), sources };
    }),
    ...bitcoinSearchIndex(content.bitcoinLessons || [], content.bitcoinResources || []),
    ...(content.bitcoinStudyGuides || []).map(guide => {
      const linkedResources = guide.sourceIds.flatMap(id => { const resource = bitcoinResourceById.get(id); return resource ? [resource] : []; });
      const sources = [guide.summary, ...guide.sections.flatMap(section => [section.heading, ...section.paragraphs]), guide.example,
        ...linkedResources.flatMap(bitcoinSourceText),
      ];
      const href = `/academy/bitcoin/topics/${guide.slug}#topic-summary`;
      return { id: guide.id, kind: 'Academy' as const, title: guide.title, description: guide.summary,
        courseLabel: '비트코인 주제별 해설', href, readingHref: href,
        text: [guide.title, ...(guide.aliases || []), '비트코인 주제별 해설', ...sources, ...linkedResources.flatMap(bitcoinSourceAliases)].join(' '), sources };
    }),
  ];
}

export function searchContent(index: SearchResult[], query: string, limit: number | null = 24): SearchResult[] {
  const normalized = normalizeQuery(query.slice(0, 160));
  if (!normalized) return index.filter(item => item.kind === '페이지');
  const boundedQuery = query.slice(0, 160);
  const episodes = queryEpisodes(boundedQuery);
  // A localized part label can refer to an article in the Bitcoin course. Keep bare N편,
  // explicit EP labels and supplements tied to published video metadata.
  const bitcoinReading = /비트코인|bitcoin|比特币|ビットコイン/iu.test(normalized) ? queryReadingOrder(boundedQuery) : null;
  // The course name identifies metadata rather than article body text. Also keep
  // the original Korean course query usable after choosing another site language.
  const matchingQuery = bitcoinReading ? bitcoinReading.query.replace(/비트코인(?:\s*기초)?|bitcoin|比特币|ビットコイン/giu, ' ') : boundedQuery;
  const explicitVideo = episodes.length > 0 || /(?:^| )(?:영상|동영상|비디오|videos?|動画|ビデオ|视频|影片)(?: |$)/u.test(normalized);
  const topic = questionSearchTopic(boundedQuery);
  const intendedIds: readonly string[] = topic ? searchTopicIds[topic] : [];
  const firstResultId = topic === 'siteHelp' || topic === 'nodeBenefitStart' || topic === 'nodeParticipation' ? searchTopicIds[topic][0] : undefined;
  const rank = (item: SearchResult) => {
    const title = normalizeQuery(item.title);
    return (title === normalized ? 100 : title.startsWith(normalized) ? 60 : title.includes(normalized) ? 30 : 0)
      + normalized.split(' ').filter(token => findQueryToken(title, token) !== -1).length;
  };
  const ranked = index.filter(item => (bitcoinReading ? item.bitcoinReadingOrder === bitcoinReading.order : episodes.every(episode => item.videoEpisodeLabel === episode)) && (matchesQuery(`${item.title} ${item.description} ${item.text}`, matchingQuery) || intendedIds.includes(item.id) || item.idAliases?.some(id => intendedIds.includes(id))))
    .sort((a, b) => Number(b.id === firstResultId) - Number(a.id === firstResultId) || rank(b) - rank(a));
  return (limit === null ? ranked : ranked.slice(0, Number.isSafeInteger(limit) && limit > 0 ? limit : 24)).map(item => {
    if (!item.readingHref) return item;
    // Body excerpts describe the reading summary; episode and visible-title
    // searches retain the corresponding published video as their first step.
    const videoIntent = item.videoHref && (explicitVideo || matchesQuery(item.title, boundedQuery));
    return { ...item, href: videoIntent ? item.videoHref! : item.readingHref };
  });
}

export type RelatedSearch = { id: string; title: string; query: string };
/** Fresh query choices, never result identities for the original empty query. */
export function relatedSearches(index: SearchResult[], query: string): RelatedSearch[] {
  if (searchContent(index, query).length) return [];
  const ids = [...new Set(relatedSearchTopics(query).flatMap(topic => [...searchTopicIds[topic]]))];
  return ids.flatMap(id => {
    const item = index.find(result => result.id === id);
    return item ? [{ id: item.id, title: item.title, query: item.title }] : [];
  }).slice(0, 3);
}
