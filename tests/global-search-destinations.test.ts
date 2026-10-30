import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { lessons } from '../src/data/academy.ts';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';
import { createSearchPreview } from '../src/lib/search-preview.ts';

const guides = JSON.parse(readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
const faqs = JSON.parse(readFileSync(new URL('../src/data/faqs.json', import.meta.url), 'utf8'));
const index = createSearchIndex({ guides, lessons, faqs });

test('a body-only node search opens the reading summary while preserving its original excerpt and result order', () => {
  const results = searchContent(index, '현금 수익률');
  assert.deepEqual(results.map(item => item.id), ['faq-11', 'guide-node-basics', 'guide-update-check', 'guide-reward-weights', 'lesson-05']);
  const node = results.find(item => item.id === 'lesson-05')!;
  assert.equal(node.href, '/academy/05#lesson-summary');
  assert.match(createSearchPreview(node, '현금 수익률')?.text || '', /컴퓨팅 파워 비율은 현금 수익률이 아닙니다/);
});

test('OneAI content searches land at their reading summaries without changing matching identities', () => {
  const results = searchContent(index, 'OneAI 구상');
  assert.deepEqual(results.map(item => item.id), ['guide-project-overview', 'lesson-02', 'guide-market-connection', 'lesson-01', 'lesson-07', 'lesson-08']);
  assert.equal(results.find(item => item.id === 'lesson-02')?.href, '/academy/02#lesson-summary');
  assert.equal(results.find(item => item.id === 'lesson-01')?.href, '/academy/01#lesson-summary');
});

test('explicit episode, video and visible video-title searches retain the published video destinations', () => {
  for (const [query, id, href] of [
    ['EP.02', 'lesson-05', '/academy/05#video-02'],
    ['EP.06 OneAI', 'lesson-02', '/academy/02#video-06'],
    ['EP.05-1', 'video-06-1', '/academy/06#video-05-1'],
    ['노드 영상', 'lesson-05', '/academy/05#video-02'],
    ['어떤 프로젝트인가요', 'lesson-01', '/academy/01#video-01'],
  ]) {
    assert.equal(searchContent(index, query).find(item => item.id === id)?.href, href, query);
  }
});

test('a content result retains independent reading and exact video targets for its companion links', () => {
  const node = searchContent(index, '현금 수익률').find(item => item.id === 'lesson-05')!;
  assert.equal(node.readingHref, '/academy/05#lesson-summary');
  assert.equal(node.videoHref, '/academy/05#video-02');
  const supplement = searchContent(index, 'EP.05-1')[0];
  assert.equal(supplement.videoHref, '/academy/06#video-05-1');
  assert.equal(supplement.readingHref, undefined, 'the supplement does not claim a matching reading summary');
});

test('separated project roles remain discoverable with the authored role as their excerpt', () => {
  const result = searchContent(index, 'OSEY 안내자').find(item => item.id === 'lesson-01');
  assert.ok(result);
  assert.equal(result.href, '/academy/01#lesson-summary');
  assert.equal(createSearchPreview(result, 'OSEY 안내자')?.text, 'OSEY는 이 사이트에서 자료를 풀어 설명하는 안내자입니다.');
});

test('source detail notes retain searchable A2 qualifications after leaving the short introduction', () => {
  const result = searchContent(index, 'A2 생태계 순서').find(item => item.id === 'lesson-01');
  assert.ok(result);
  assert.equal(result.href, '/academy/01#lesson-summary');
  assert.match(createSearchPreview(result, 'A2 생태계 순서')?.text || '', /A2는 본사가 설명한 생태계 순서/);
});
