import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from '../src/data/academy.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import { youtubeVideoId } from '../src/lib/safety.ts';
import { ga4Campaign, ga4Referrer, ga4Route, ga4VideoCatalog } from '../src/i18n/ga4-config.ts';

test('GA4 only recognizes exact public learning routes in all seven locales', () => {
  for (const prefix of ['', '/en', '/zh-CN', '/ja', '/es', '/id', '/vi']) {
    for (const path of ['/', '/about', '/start', '/guides', '/guides/oneai-overview', '/academy', '/academy/02', '/academy/06', '/academy/07', '/academy/08']) {
      const value = ga4Route(prefix + (path === '/' && prefix ? '' : path));
      assert.equal(value?.target, path);
      assert.equal(value?.locale, prefix.slice(1) || 'ko');
      assert.ok(value?.title);
    }
    for (const path of ['/nodes', '/staking', '/support', '/dashboard', '/search', '/analytics', '/account', '/academy/99', '/guides/private', '/academy/02/', '/academy/02?email=private', '/academy/02#secret']) assert.equal(ga4Route(prefix + path), null, prefix + path);
  }
  for (const path of ['/ko', '//academy/01', '/fr/academy/01', '/academy/%30%31', '/resources', '/glossary']) assert.equal(ga4Route(path), null);
});

test('every real published video, including global vision EP08 and the supplement, has fixed GA4 metadata', () => {
  const catalog = getPublishedVideos(lessons);
  assert.equal(catalog.length, 9);
  assert.deepEqual(Object.keys(ga4VideoCatalog).sort(), catalog.map(video => youtubeVideoId(video.youtubeUrl)).sort());
  for (const video of catalog) {
    const metadata = ga4VideoCatalog[youtubeVideoId(video.youtubeUrl)!];
    assert.equal(metadata.lesson_id, video.lessonId);
    assert.equal(metadata.video_episode, video.episodeLabel);
    assert.equal(metadata.video_provider, 'youtube');
  }
});

test('attribution emits all six campaign fields and rejects values that can contain personal data', () => {
  assert.deepEqual(ga4Campaign('?utm_id=oct26&utm_source=youtube&utm_medium=organic_video&utm_campaign=academy&utm_term=ep06&utm_content=description'), {
    campaign_id: '', campaign_source: 'youtube', campaign_medium: 'organic_video', campaign_name: 'academy', campaign_term: '', campaign_content: '',
  });
  const empty = { campaign_id: '', campaign_source: '', campaign_medium: '', campaign_name: '', campaign_term: '', campaign_content: '' };
  assert.deepEqual(ga4Campaign('?utm_source=person%40example.com&utm_medium=first+last&utm_campaign=https%3A%2F%2Fsecret.test&utm_term=%2B821012345678&utm_content=%EC%9D%B4%EB%A6%84&gclid=secret&wbraid=secret'), empty);
  assert.deepEqual(ga4Campaign(''), empty);
  assert.equal(ga4Campaign('?utm_source=first&utm_source=second').campaign_source, '');
  assert.equal(ga4Campaign('?utm_source=' + 'a'.repeat(65)).campaign_source, '');
  assert.deepEqual(ga4Campaign('?utm_id=private_token&utm_term=private_token&utm_content=private_token'), empty);
});

test('referrer contains only a public HTTP origin, never a path, query, login or fragment', () => {
  assert.equal(ga4Referrer('https://www.youtube.com/watch?v=private#secret'), 'https://www.youtube.com/');
  assert.equal(ga4Referrer('https://osey.app/support?question=private'), 'https://osey.app/');
  for (const value of ['', 'not a url', 'file:///private', 'https://person:secret@example.com/path']) assert.equal(ga4Referrer(value), '');
});
