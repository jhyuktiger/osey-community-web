import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lessons } from '../src/data/academy.ts';
import * as academyVideos from '../src/lib/academy-videos.ts';
import { getPublishedLessons, getVideoNeighbors } from '../src/lib/academy-videos.ts';

test('publication episode numbers are separate from stable reading guide IDs', () => {
  assert.deepEqual(getPublishedLessons(lessons).map(lesson => [lesson.id, lesson.videoEpisode]), [['01',1],['05',2],['03',3],['04',4],['06',5],['02',6],['07',7],['08',8]]);
  assert.equal(lessons.find(lesson => lesson.id === '02')?.youtubeUrl, 'https://www.youtube.com/shorts/W0BkfjaXuj8');
  assert.deepEqual(lessons.map(lesson => lesson.id), ['01','02','03','04','05','06','07','08']);
});

test('video order is publication order without changing the reading curriculum', () => {
  const input = [lessons[4], lessons[1], lessons[0]];
  assert.deepEqual(getPublishedLessons(input).map(lesson => lesson.id), ['01','05','02']);
  assert.deepEqual(input.map(lesson => lesson.id), ['05','02','01']);
});

test('EP07 opens the verified AI business video on guide07 with its duration and source language', () => {
  const video = academyVideos.getPublishedVideos(lessons).find(video => video.key === '07');
  assert.equal(video?.title, '오디세이의 AI 사업은 어디까지 확장될까요? | EP.07');
  assert.equal(video?.shortTitle, 'AI 사업 확장');
  assert.equal(video?.youtubeUrl, 'https://www.youtube.com/shorts/j_dO-7a8OSY');
  assert.equal(video?.durationSeconds, 168);
  assert.equal(video?.aspect, 'portrait');
  assert.equal(video?.originalLanguage, 'ko');
  assert.equal(video?.href, '/academy/07');
});

test('EP08 publishes global vision on the existing guide08 and extends video navigation', () => {
  const video = academyVideos.getPublishedVideos(lessons).find(video => video.key === '08');
  assert.equal(video?.title, '오디세이가 바라보는 글로벌 비전 | EP.08');
  assert.equal(video?.youtubeUrl, 'https://www.youtube.com/shorts/XwOawZVuo9o');
  assert.equal(video?.durationSeconds, 168);
  assert.equal(video?.aspect, 'portrait');
  assert.equal(video?.originalLanguage, 'ko');
  assert.equal(video?.href, '/academy/08');
  assert.equal(academyVideos.getPublishedVideoNeighbors(lessons, '07').next?.key, '08');
  assert.equal(academyVideos.getPublishedVideoNeighbors(lessons, '08').previous?.key, '07');
  assert.equal(academyVideos.getPublishedVideoNeighbors(lessons, '08').next, null);
});

test('unpublished, invalid and unnumbered video entries never get promoted', () => {
  const valid = { ...lessons[4], videoEpisode: 2 };
  const invalid = [
    {...valid, id:'bad-url', youtubeUrl:'https://example.com/pretend-video'},
    {...valid, id:'no-url', youtubeUrl:null},
    {...valid, id:'no-episode', videoEpisode:undefined},
    {...valid, id:'zero', videoEpisode:0},
    {...valid, id:'fraction', videoEpisode:1.5},
  ];
  assert.deepEqual(getPublishedLessons([...invalid, valid]).map(lesson => lesson.id), ['05']);
});

test('published video navigation is independent from adjacent reading guides', () => {
  assert.equal(getVideoNeighbors(lessons, '01').previous, null);
  assert.equal(getVideoNeighbors(lessons, '01').next?.id, '05');
  assert.equal(getVideoNeighbors(lessons, '05').previous?.id, '01');
  assert.equal(getVideoNeighbors(lessons, '05').next?.id, '03');
  assert.equal(getVideoNeighbors(lessons, '03').previous?.id, '05');
  assert.equal(getVideoNeighbors(lessons, '03').next?.id, '04');
  assert.equal(getVideoNeighbors(lessons, '04').next?.id, '06');
  assert.equal(getVideoNeighbors(lessons, '06').previous?.id, '04');
  assert.equal(getVideoNeighbors(lessons, '06').next?.id, '02');
  assert.equal(getVideoNeighbors(lessons, '02').previous?.id, '06');
  assert.equal(getVideoNeighbors(lessons, '02').next?.id, '07');
  assert.equal(getVideoNeighbors(lessons, '07').previous?.id, '02');
  assert.equal(getVideoNeighbors(lessons, '07').next?.id, '08');
  assert.equal(getVideoNeighbors(lessons, '08').previous?.id, '07');
  assert.equal(getVideoNeighbors(lessons, '08').next, null);
  assert.deepEqual(getVideoNeighbors(lessons,'unknown'), {previous:null,next:null});
  assert.deepEqual(getVideoNeighbors([], '01'), {previous:null,next:null});
});

test('the supplementary episode remains distinct before EP06 through EP08 on eight stable reading guides', () => {
  assert.equal(typeof academyVideos.getPublishedVideos, 'function');
  const videos = academyVideos.getPublishedVideos(lessons);
  assert.deepEqual(videos.map(video => [video.key, video.lessonId, video.episodeLabel, video.href]), [
    ['01', '01', '01', '/academy/01'],
    ['05', '05', '02', '/academy/05'],
    ['03', '03', '03', '/academy/03'],
    ['04', '04', '04', '/academy/04'],
    ['06', '06', '05', '/academy/06'],
    ['06-1', '06', '05-1', '/academy/06#video-05-1'],
    ['02', '02', '06', '/academy/02'],
    ['07', '07', '07', '/academy/07'],
    ['08', '08', '08', '/academy/08'],
  ]);
  const { summary: _summary, ...supplement } = videos.find(video => video.key === '06-1')!;
  assert.deepEqual(supplement, {
    key: '06-1', lessonId: '06', episodeLabel: '05-1', videoEpisode: 5,
    title: 'VIP 등급은 어떻게 달성할까요? | EP.05-1', shortTitle: 'VIP 등급', durationSeconds: 170,
    youtubeUrl: 'https://www.youtube.com/shorts/DM4ZV21jXyM',
    aspect: 'portrait', originalLanguage: 'ko', href: '/academy/06#video-05-1',
  });
  assert.equal(videos.find(video => video.key === '06')?.youtubeUrl, 'https://www.youtube.com/shorts/lq0XpqfWpg4');
  assert.equal(videos.at(-1)?.youtubeUrl, 'https://www.youtube.com/shorts/XwOawZVuo9o');
  assert.equal(getPublishedLessons(lessons).length, 8);
  assert.equal(videos.length, 9);
  assert.deepEqual(lessons.map(lesson => lesson.id), ['01','02','03','04','05','06','07','08']);
});

test('supplement navigation follows the primary episode without inventing a new lesson', () => {
  assert.equal(typeof academyVideos.getPublishedVideoNeighbors, 'function');
  assert.equal(academyVideos.getPublishedVideoNeighbors(lessons, '06').next?.key, '06-1');
  assert.equal(academyVideos.getPublishedVideoNeighbors(lessons, '06-1').previous?.key, '06');
  assert.equal(academyVideos.getPublishedVideoNeighbors(lessons, '06-1').next?.key, '02');
  assert.equal(academyVideos.getPublishedVideoNeighbors(lessons, '02').previous?.key, '06-1');
  assert.equal(academyVideos.getPublishedVideoNeighbors(lessons, '02').next?.key, '07');
  assert.equal(academyVideos.getPublishedVideoNeighbors(lessons, '07').previous?.key, '02');
  assert.equal(academyVideos.getPublishedVideoNeighbors(lessons, '07').next?.key, '08');
  assert.equal(academyVideos.getPublishedVideoNeighbors(lessons, '08').previous?.key, '07');
  assert.equal(academyVideos.getPublishedVideoNeighbors(lessons, '08').next, null);
  assert.deepEqual(academyVideos.getPublishedVideoNeighbors(lessons, 'unknown'), { previous: null, next: null });
});

test('a public video without a supplied title retains its episode in the inquiry reference', () => {
  const input = [{ ...lessons[1], videoTitle: undefined, videoEpisode: 3, youtubeUrl: 'https://www.youtube.com/watch?v=lgdE_U85d4I' }];
  assert.equal(academyVideos.getPublishedVideos(input)[0].title, 'OneAI, 어떤 서비스를 이용할 수 있을까요? | EP.03');
});

test('only valid supplementary URLs and parent-matching episode identifiers enter the public catalog', () => {
  assert.equal(typeof academyVideos.getPublishedVideos, 'function');
  const parent = lessons.find(lesson => lesson.id === '06')!;
  const valid = parent.supplementaryVideos![0];
  for (const patch of [
    { youtubeUrl: 'https://example.com/watch?v=DM4ZV21jXyM' },
    { key: '06-1#inquiry' },
    { key: '07-1' },
    { episodeLabel: '05-1?inquiry=private' },
    { episodeLabel: '06-1' },
    { videoEpisode: 5.1 },
  ]) {
    const input = [{ ...parent, supplementaryVideos: [{ ...valid, ...patch }] }];
    assert.deepEqual(academyVideos.getPublishedVideos(input).map(video => video.key), ['06']);
  }
  const input = [{ ...parent, supplementaryVideos: [valid, valid] }];
  assert.deepEqual(academyVideos.getPublishedVideos(input).map(video => video.key), ['06', '06-1']);
});
