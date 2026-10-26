import type { Lesson } from '../../src/data/academy.ts';
import { getPublishedVideos } from '../../src/lib/academy-videos.ts';
import { READING_LESSON_IDS } from '../../src/lib/reading-progress.ts';
import { youtubeVideoId } from '../../src/lib/safety.ts';
import { formatVideoDuration } from '../../src/lib/academy-time.ts';

type InquiryReference = { id: string; title: string; sourceHref: string; videoUrl?: string };
type DurationSource = { videoId: string; sourceUrl: string; title: string; channelId: string; durationSeconds: number; metadataField: string; sourceHtmlSha256: string };
type Ga4Video = { lesson_id: string; video_episode: string; video_provider: string; video_title: string };
export type PublicationInput = {
  lessons: Lesson[];
  guideIds: string[];
  usageVideoIds: string[];
  ga4VideoCatalog: Record<string, Ga4Video>;
  inquiries: Record<string, InquiryReference | null>;
  durationSources: { checkedDate: string; expectedChannelId: string; items: DurationSource[] };
  dictionaries: Record<string, Record<string, string>>;
};

const foreignLocales = ['en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const normalizedTitle = (value: string) => value.trim().replace(/\s+/g, ' ');
const nonempty = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const sameSet = (left: readonly string[], right: readonly string[]) =>
  new Set(left).size === left.length && new Set(right).size === right.length && [...left].sort().join('\n') === [...right].sort().join('\n');
const duplicateValues = (values: readonly string[]) => [...new Set(values.filter((value, index) => values.indexOf(value) !== index))];

/** Offline authoring gate. It checks retained references, not live YouTube availability. */
export function validateAcademyPublication(input: PublicationInput): string[] {
  const errors: string[] = [];
  const { lessons, durationSources } = input;
  if (lessons.map(lesson => lesson.id).join(',') !== READING_LESSON_IDS.join(',')) errors.push('Keep stable reading IDs and order 01–08; videos do not create another reading record.');
  const guideIds = new Set(input.guideIds);
  const primary = lessons.filter(lesson => lesson.youtubeUrl !== null);
  for (const lesson of lessons) {
    if (![lesson.title, lesson.subtitle, lesson.summary, lesson.category].every(nonempty) || !lesson.points.length || !lesson.points.every(nonempty)) errors.push(`Reading content is missing for ${lesson.id}.`);
    for (const id of lesson.guides) if (!guideIds.has(id)) errors.push(`Unknown guide reference ${id} in ${lesson.id}.`);
    if (lesson.youtubeUrl !== null && (!youtubeVideoId(lesson.youtubeUrl) || !Number.isSafeInteger(lesson.videoEpisode) || (lesson.videoEpisode ?? 0) < 1)) errors.push(`Invalid source video in ${lesson.id}: supply a public YouTube URL and positive integer episode.`);
    if (lesson.youtubeUrl === null && lesson.supplementaryVideos?.length) errors.push(`Unpublished parent ${lesson.id} cannot expose supplementary videos.`);
  }
  for (const episode of duplicateValues(primary.map(lesson => String(lesson.videoEpisode)))) errors.push(`Found duplicate episode ${episode} on primary videos.`);
  const videos = getPublishedVideos(lessons);
  const configured = primary.length + lessons.reduce((count, lesson) => count + (lesson.supplementaryVideos?.length ?? 0), 0);
  if (videos.length !== configured) errors.push('A configured source video was silently omitted; check supplementary keys, episode labels, parent episode and URL.');
  for (const key of duplicateValues(videos.map(video => video.key))) errors.push(`Found duplicate video key ${key}.`);
  for (const episode of duplicateValues(videos.map(video => video.episodeLabel))) errors.push(`Found duplicate episode label ${episode}.`);
  const videoIds = videos.map(video => youtubeVideoId(video.youtubeUrl)!).filter(Boolean);
  for (const id of duplicateValues(videoIds)) errors.push(`Found duplicate video ID ${id}.`);
  if (!sameSet(videoIds, input.usageVideoIds)) errors.push('The usage video IDs must match the complete public video catalog, without duplicates or unpublished entries.');
  if (!sameSet(videoIds, Object.keys(input.ga4VideoCatalog))) errors.push('The GA4 video IDs must match the complete public video catalog.');
  if (!validDate(durationSources.checkedDate) || !nonempty(durationSources.expectedChannelId)) errors.push('Duration source date or expected source channel is missing or invalid.');
  if (!sameSet(videoIds, durationSources.items.map(item => item.videoId))) errors.push('The duration source video IDs must match the complete public video catalog.');
  for (const video of videos) {
    const id = youtubeVideoId(video.youtubeUrl)!;
    if (!nonempty(video.title) || !video.title.endsWith(` | EP.${video.episodeLabel}`)) errors.push(`Video title/episode mismatch in ${video.key}; use the verified title ending | EP.${video.episodeLabel}.`);
    if (!['ko', 'ko-en'].includes(video.originalLanguage ?? '')) errors.push(`Missing or unsupported source language in video ${video.key}.`);
    if (!formatVideoDuration(video.durationSeconds)) errors.push(`Missing positive whole-second duration in video ${video.key}.`);
    const inquiry = input.inquiries[video.key];
    if (!inquiry || inquiry.id !== `video-${video.key}` || inquiry.title !== video.title || inquiry.sourceHref !== video.href || inquiry.videoUrl !== video.youtubeUrl) errors.push(`Mismatched inquiry reference for video ${video.key}.`);
    const ga4 = input.ga4VideoCatalog[id];
    if (ga4 && (ga4.lesson_id !== video.lessonId || ga4.video_episode !== video.episodeLabel || ga4.video_provider !== 'youtube' || ga4.video_title !== `OSEY Academy EP${video.episodeLabel}`)) errors.push(`Mismatched GA4 metadata for ${id}.`);
    const source = durationSources.items.find(item => item.videoId === id);
    if (source) {
      if (source.durationSeconds !== video.durationSeconds || source.metadataField !== 'ytInitialPlayerResponse.videoDetails.lengthSeconds' || !/^[a-f0-9]{64}$/.test(source.sourceHtmlSha256)) errors.push(`Mismatched or incomplete duration source for ${id}.`);
      if (normalizedTitle(source.title) !== normalizedTitle(video.title)) errors.push(`Mismatched title source for ${id}.`);
      if (source.channelId !== durationSources.expectedChannelId || source.sourceUrl !== `https://www.youtube.com/watch?v=${id}`) errors.push(`Mismatched source channel or official watch reference for ${id}.`);
    }
  }
  const strings = new Set(lessons.flatMap(lesson => [lesson.title, lesson.subtitle, lesson.category, ...lesson.points, lesson.summary,
    lesson.videoTitle, lesson.videoShortTitle, ...(lesson.supplementaryVideos ?? []).flatMap(video => [video.title, video.shortTitle, video.summary])]).filter((value): value is string => typeof value === 'string' && /[가-힣]/.test(value)));
  for (const locale of foreignLocales) for (const source of strings) if (!nonempty(input.dictionaries[locale]?.[source])) errors.push(`Missing ${locale} translation: ${source}`);
  return errors;
}

const startMarker = '<!-- academy-inventory:start -->';
const endMarker = '<!-- academy-inventory:end -->';
const markdownText = (text: string) => text.replace(/\\/g, '\\\\').replace(/[\r\n]+/g, ' ').replace(/\|/g, '\\|').replace(/\[/g, '\\[').replace(/\]/g, '\\]').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function renderAcademyInventory(lessons: readonly Lesson[]): string {
  const videos = getPublishedVideos(lessons);
  return [startMarker, '### Academy 발행 목록', '',
    `학습 가이드 ${lessons.length}개 · 공개 영상 ${videos.length}개${videos.length ? ` · 최근 공개 EP.${videos.at(-1)!.episodeLabel}` : ''}`,
    '', '| 회차 | 제목 | 학습 가이드 | 영상 길이 |', '| --- | --- | --- | --- |',
    ...videos.map(video => `| EP.${video.episodeLabel} | [${markdownText(video.title.replace(/ \| EP\.\d+(?:-\d+)?$/, ''))}](${video.youtubeUrl}) | [${video.lessonId}](https://osey.app/academy/${video.lessonId}#video-${video.episodeLabel}) | ${formatVideoDuration(video.durationSeconds) ?? '확인 필요'} |`),
    '', '이 목록은 `src/data/academy.ts`에서 생성합니다. 변경 후 `npm run test:content -- --write`로 갱신하고 기본 검사로 재확인하세요.', endMarker].join('\n');
}

function inventoryRange(readme: string): { start: number; end: number } | null {
  const start = readme.indexOf(startMarker), end = readme.indexOf(endMarker);
  if (start < 0 || end < start || readme.indexOf(startMarker, start + 1) >= 0 || readme.indexOf(endMarker, end + 1) >= 0) return null;
  return { start, end: end + endMarker.length };
}
export function checkAcademyInventory(readme: string, inventory: string): string | null {
  const range = inventoryRange(readme);
  if (!range) return 'README Academy inventory markers are missing, duplicated or out of order.';
  return readme.slice(range.start, range.end).replaceAll('\r\n', '\n') === inventory ? null : 'README Academy inventory is stale; run npm run test:content -- --write after fixing metadata.';
}
export function replaceAcademyInventory(readme: string, inventory: string): string {
  const range = inventoryRange(readme);
  if (!range) throw new Error('README Academy inventory markers are missing, duplicated or out of order.');
  const block = readme.includes('\r\n') ? inventory.replaceAll('\n', '\r\n') : inventory;
  return readme.slice(0, range.start) + block + readme.slice(range.end);
}
