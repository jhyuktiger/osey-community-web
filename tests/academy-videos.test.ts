import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lessons } from '../src/data/academy.ts';
import { getPublishedLessons, getVideoNeighbors } from '../src/lib/academy-videos.ts';

test('publication episode numbers are separate from stable reading guide IDs', () => {
  assert.deepEqual(lessons.filter(lesson => lesson.youtubeUrl).map(lesson => [lesson.id, lesson.videoEpisode]), [['01',1],['05',2]]);
  assert.equal(lessons.find(lesson => lesson.id === '02')?.youtubeUrl, null);
  assert.deepEqual(lessons.map(lesson => lesson.id), ['01','02','03','04','05','06','07','08']);
});

test('video order is publication order without changing the reading curriculum', () => {
  const input = [lessons[4], lessons[1], lessons[0]];
  assert.deepEqual(getPublishedLessons(input).map(lesson => lesson.id), ['01','05']);
  assert.deepEqual(input.map(lesson => lesson.id), ['05','02','01']);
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
  assert.equal(getVideoNeighbors(lessons, '05').next, null);
  for (const id of ['02','03','08','unknown']) assert.deepEqual(getVideoNeighbors(lessons,id), {previous:null,next:null});
  assert.deepEqual(getVideoNeighbors([], '01'), {previous:null,next:null});
});
