import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lessons } from '../src/data/academy.ts';
import guides from '../src/data/guides.json' with { type: 'json' };
import sources from '../assets/content/academy-video-duration-sources.json' with { type: 'json' };
import { usageVideoIds } from '../src/i18n/usage-events.ts';
import { ga4VideoCatalog } from '../src/i18n/ga4-config.ts';
import { resolveInquiryContext } from '../src/lib/inquiry-context.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import { validateAcademyPublication, renderAcademyInventory, checkAcademyInventory, replaceAcademyInventory, type PublicationInput } from '../scripts/lib/academy-publication.ts';

function fixture(): PublicationInput {
  return structuredClone({
    lessons, guideIds: guides.map(guide => guide.id), usageVideoIds: [...usageVideoIds], ga4VideoCatalog,
    inquiries: Object.fromEntries(getPublishedVideos(lessons).map(video => [video.key, resolveInquiryContext(`video-${video.key}`)])),
    durationSources: sources,
    dictionaries: Object.fromEntries(['en','zh-CN','ja','es','id','vi'].map(locale => [locale, JSON.parse(readFileSync(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'))])),
  });
}

test('current source metadata, references and all six translation dictionaries agree', () => {
  assert.deepEqual(validateAcademyPublication(fixture()), []);
});

test('invalid raw publication URLs fail instead of silently shrinking the public catalog', () => {
  const data=fixture(); data.lessons[0].youtubeUrl='https://example.com/watch?v=lgdE_U85d4I';
  assert.ok(validateAcademyPublication(data).some(message => message.includes('source video') && message.includes('01')));
});

test('stable reading IDs, publication episodes and video identifiers cannot collide', () => {
  const data=fixture(); data.lessons[1].videoEpisode=1; data.lessons[2].youtubeUrl=data.lessons[0].youtubeUrl;
  const errors=validateAcademyPublication(data);
  assert.ok(errors.some(message => message.includes('duplicate episode')));
  assert.ok(errors.some(message => message.includes('duplicate video ID')));
  data.lessons.reverse();
  assert.ok(validateAcademyPublication(data).some(message => message.includes('stable reading IDs')));
});

test('usage and GA4 references must include every public video and its exact guide and episode', () => {
  const data=fixture(); data.usageVideoIds.pop(); data.ga4VideoCatalog.W0BkfjaXuj8.lesson_id='05';
  const errors=validateAcademyPublication(data);
  assert.ok(errors.some(message => message.includes('usage video IDs')));
  assert.ok(errors.some(message => message.includes('GA4 metadata') && message.includes('W0BkfjaXuj8')));
});

test('inquiry references cannot point at another video or reading guide', () => {
  const data=fixture(); data.inquiries['02']!.videoUrl=lessons[0].youtubeUrl!;
  assert.ok(validateAcademyPublication(data).some(message => message.includes('inquiry reference') && message.includes('02')));
});

test('published durations and titles must match retained official channel evidence', () => {
  const data=fixture(); data.lessons[0].videoDurationSeconds=99; data.lessons[1].videoTitle='Wrong title | EP.06';
  const errors=validateAcademyPublication(data);
  assert.ok(errors.some(message => message.includes('duration source') && message.includes('lgdE_U85d4I')));
  assert.ok(errors.some(message => message.includes('title source') && message.includes('W0BkfjaXuj8')));
  data.durationSources.items[0].channelId='another-channel';
  assert.ok(validateAcademyPublication(data).some(message => message.includes('source channel')));
});

test('retained evidence requires a real calendar date rather than only a date-shaped string', () => {
  for (const checkedDate of ['', '2026-02-30', '2026-99-01']) {
    const data = fixture();
    data.durationSources.checkedDate = checkedDate;
    assert.ok(validateAcademyPublication(data).some(message => message.includes('source date')), checkedDate);
  }
});

test('missing translations, guide references and source-language metadata fail with an actionable location', () => {
  const data=fixture(); delete data.dictionaries.es[lessons[0].videoTitle!]; data.lessons[0].guides.push('missing-guide'); data.lessons[0].videoOriginalLanguage=undefined;
  const errors=validateAcademyPublication(data);
  assert.ok(errors.some(message => message.includes('es translation') && message.includes('EP.01')));
  assert.ok(errors.some(message => message.includes('guide reference') && message.includes('missing-guide')));
  assert.ok(errors.some(message => message.includes('source language') && message.includes('01')));
});

test('README inventory drift is detected without writing and explicit replacement preserves surrounding content', () => {
  const input=fixture(); const inventory=renderAcademyInventory(input.lessons);
  assert.match(inventory,/공개 영상 9개 · 최근 공개 EP\.08/); assert.match(inventory,/EP\.06/); assert.match(inventory,/EP\.05-1/);
  const original='Before\n<!-- academy-inventory:start -->\nStale count 6\n<!-- academy-inventory:end -->\nAfter\n';
  assert.match(checkAcademyInventory(original,inventory) || '',/stale/);
  const next=replaceAcademyInventory(original,inventory);
  assert.equal(checkAcademyInventory(next,inventory),null);
  assert.ok(next.startsWith('Before\n')); assert.ok(next.endsWith('\nAfter\n'));
  assert.equal(checkAcademyInventory(original,inventory)?.includes('stale'),true);
  assert.throws(()=>replaceAcademyInventory('Missing marker',inventory),/markers/);
});

test('a newly verified supplement on an existing guide extends inventory without changing a hardcoded video count', () => {
  const data=fixture(), lesson=data.lessons.find(item => item.id==='08')!;
  const title=`${lesson.title} 추가 설명 | EP.08-1`, youtubeUrl='https://www.youtube.com/shorts/NewVideo008';
  lesson.supplementaryVideos=[{key:'08-1',episodeLabel:'08-1',videoEpisode:8,title,durationSeconds:120,youtubeUrl,aspect:'portrait',originalLanguage:'ko'}];
  data.usageVideoIds.push('NewVideo008');
  data.ga4VideoCatalog.NewVideo008={lesson_id:'08',video_episode:'08-1',video_provider:'youtube',video_title:'OSEY Academy EP08-1'};
  data.inquiries['08-1']={id:'video-08-1',title,sourceHref:'/academy/08#video-08-1',videoUrl:youtubeUrl};
  data.durationSources.items.push({videoId:'NewVideo008',sourceUrl:'https://www.youtube.com/watch?v=NewVideo008',title,channelId:data.durationSources.expectedChannelId,durationSeconds:120,metadataField:'ytInitialPlayerResponse.videoDetails.lengthSeconds',sourceHtmlSha256:'0'.repeat(64)});
  for(const dictionary of Object.values(data.dictionaries))dictionary[title]='A fixture-only translated video title | EP.08-1';
  assert.deepEqual(validateAcademyPublication(data),[]);
  assert.match(renderAcademyInventory(data.lessons),/학습 가이드 8개 · 공개 영상 10개/);
});

test('a malformed supplementary entry cannot be silently omitted from publication', () => {
  const data=fixture(); data.lessons.find(item=>item.id==='06')!.supplementaryVideos![0].episodeLabel='06-1';
  assert.ok(validateAcademyPublication(data).some(message=>message.includes('silently omitted')));
});
