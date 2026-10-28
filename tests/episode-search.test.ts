import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lessons, type Lesson } from '../src/data/academy.ts';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';
import { createSearchPreview } from '../src/lib/search-preview.ts';
import { matchesQuery, normalizeQuery, normalizeQueryWithOffsets } from '../src/lib/search.ts';

const episodeLabels = ['EP.02', 'EP02', 'EP2', 'ep 2', 'episode 02', 'ＥＰ．０２', '에피소드2', '第2集', '第２期', 'エピソード2', '第2話', 'episodio2', 'episodio 02'];

test('explicit episode labels share a single canonical token across all six locales', () => {
  for (const label of episodeLabels) assert.equal(normalizeQuery(label), 'episode2', label);
  assert.equal(normalizeQuery('EP02 지갑'), 'episode2 wallet');
});

test('episode matches use the complete token while keeping other query words conjunctive', () => {
  const title = '노드, 도대체 뭘 사는 걸까요? | EP.02';
  for (const label of episodeLabels) assert.equal(matchesQuery(title, label), true, label);
  assert.equal(matchesQuery(title, 'EP2 node'), true);
  assert.equal(matchesQuery(title, 'EP2 wallet'), false);
  for (const text of ['Episode 20 node', 'EP.20 node', 'separately 2026 node', 'steps 02 node', 'prepisode2 node']) {
    assert.equal(matchesQuery(text, 'EP.02'), false, text);
  }
  assert.equal(matchesQuery('발표자료 2026년', '02'), true, 'ordinary numeric search retains its previous behavior');
});

test('episode and existing Unicode aliases retain complete original grapheme offsets', () => {
  const source = '👩‍💻 ＥＰ．０２ · 지갑 Cafe\u0301';
  const mapped = normalizeQueryWithOffsets(source);
  assert.ok(mapped);
  assert.equal(mapped.text, 'episode2 wallet cafe');
  assert.equal(mapped.text, normalizeQuery(source));
  const episode = mapped.offsets.slice(0, 'episode2'.length);
  assert.ok(episode.every(range => source.slice(range.start, range.end) === 'ＥＰ．０２'));
  const walletStart = mapped.text.indexOf('wallet');
  assert.equal(source.slice(mapped.offsets[walletStart].start, mapped.offsets[walletStart + 5].end), '지갑');
  const last = mapped.offsets.at(-1)!;
  assert.equal(source.slice(last.start, last.end), 'e\u0301');
});

test('global episode intent resolves published metadata rather than dates, guide IDs or unverified titles', () => {
  const fixture = (overrides: Partial<Lesson> & { videoEpisode?: number }) => ({ ...lessons[4], ...overrides });
  const index = createSearchIndex({ guides: [], faqs: [{ q: 'separately 2026 node', a: 'steps 02', group: 'reference' }], lessons: [
    fixture({ id: '05', videoEpisode: 2, videoTitle: '노드 영상 제목', youtubeUrl: 'https://www.youtube.com/shorts/ZnJChR1Oc10' }),
    fixture({ id: '02', videoEpisode: undefined, title: 'OneAI', videoTitle: undefined, summary: 'separately 2026', youtubeUrl: null }),
    fixture({ id: '06', videoEpisode: 2, videoTitle: 'EP.02 미공개', youtubeUrl: null }),
    fixture({ id: '07', videoEpisode: 2, videoTitle: 'EP.02 잘못된 주소', youtubeUrl: 'https://example.com/watch?v=ZnJChR1Oc10' }),
    fixture({ id: '08', videoEpisode: undefined, videoTitle: 'EP.02 메타데이터 없음' }),
    fixture({ id: '20', videoEpisode: 20, videoTitle: '노드 영상 | EP.20' }),
  ] });
  for (const label of episodeLabels) assert.deepEqual(searchContent(index, label).map(item => item.id), ['lesson-05'], label);
  assert.deepEqual(searchContent(index, 'EP2 node').map(item => item.id), ['lesson-05']);
  assert.deepEqual(searchContent(index, 'EP2 wallet'), []);
  assert.deepEqual(searchContent(index, 'EP20').map(item => item.id), ['lesson-20']);
  assert.deepEqual(searchContent(index, 'EP0'), []);
});

test('published global results lead with actual video titles and identify their stable learning guide', () => {
  const index = createSearchIndex({ guides: [], faqs: [], lessons });
  const published = index.find(item => item.id === 'lesson-05')!;
  assert.equal(published.title, '노드, 도대체 뭘 사는 걸까요? | EP.02');
  assert.equal(published.kind, 'Academy');
  assert.equal(published.href, '/academy/05#video-02');
  assert.match(published.description, /공개 영상/);
  assert.match(published.description, /학습 가이드 05/);
  const reading = createSearchIndex({ guides: [], faqs: [], lessons: [{ ...lessons[7], youtubeUrl: null }] }).find(item => item.id === 'lesson-08')!;
  assert.match(reading.description, /학습 가이드 08/);
  assert.doesNotMatch(reading.description, /공개 영상/);
});

test('an episode hit explained by the visible video title does not become a punctuation-only preview', () => {
  const index = createSearchIndex({ guides: [], faqs: [], lessons });
  const published = index.find(item => item.id === 'lesson-05')!;
  assert.equal(createSearchPreview(published, 'EP.02'), null);
});

test('episode previews keep exact episode boundaries and original fullwidth highlight ranges', () => {
  const source = 'EP.20 unrelated. ＥＰ．０２ 지갑 안내입니다.';
  const preview = createSearchPreview({ id: 'fixture', kind: 'Academy', title: 'Episode20 wallet', description: '설명', href: '/academy/05', text: source, sources: [source] }, 'EP2 wallet');
  assert.ok(preview);
  assert.equal(preview.text, 'ＥＰ．０２ 지갑 안내입니다.');
  assert.deepEqual(preview.ranges.map(range => preview.text.slice(range.start, range.end)), ['ＥＰ．０２', '지갑']);
});

test('attached CJK episode queries retain the topic as a separate conjunctive condition', () => {
  const index = createSearchIndex({ guides: [], faqs: [], lessons });
  for (const query of ['第2集节点', 'エピソード2ノード', 'EP2노드', '에피소드2노드', '노드EP2']) {
    assert.equal(normalizeQuery(query), query === '노드EP2' ? 'node episode2' : 'episode2 node', query);
    assert.deepEqual(searchContent(index, query).map(item => item.id), ['lesson-05'], query);
  }
  for (const query of ['EP2지갑', 'エピソード2ウォレット', '第2集钱包', 'EP20노드', 'prepisode2노드', 'EP2node']) {
    assert.deepEqual(searchContent(index, query), [], query);
  }
  assert.equal(matchesQuery('separately 2026', 'EP2'), false);
});

test('attached CJK episode normalization preserves separate complete episode and topic graphemes', () => {
  for (const [source, episode, topic] of [
    ['👩‍💻 ＥＰ．０２노드', 'ＥＰ．０２', '노드'],
    ['第２集节点', '第２集', '节点'],
    ['エピソード２ノード', 'エピソード２', 'ノード'],
  ]) {
    const mapped = normalizeQueryWithOffsets(source);
    assert.ok(mapped, source);
    assert.equal(mapped.text, 'episode2 node', source);
    assert.equal(mapped.text, normalizeQuery(source));
    assert.ok(mapped.offsets.slice(0, 8).every(range => source.slice(range.start, range.end) === episode));
    assert.ok(mapped.offsets.slice(9).every(range => source.slice(range.start, range.end) === topic));
    const preview = createSearchPreview({ id: 'fixture', kind: 'Academy', title: '제목', description: '설명', href: '/academy/05', text: source, sources: [source] }, 'EP2 node');
    assert.ok(preview, source);
    assert.deepEqual(preview.ranges.map(range => preview.text.slice(range.start, range.end)), [episode + topic]);
  }
});

test('all eight primary episodes resolve to their existing topic guide across episode aliases', () => {
  const index = createSearchIndex({ guides: [], faqs: [], lessons });
  for (const [episode, guide] of [[1, '01'], [2, '05'], [3, '03'], [4, '04'], [5, '06'], [6, '02'], [7, '07'], [8, '08']] as const) {
    for (const query of [`EP${episode}`, `EP.0${episode}`, `${episode}편`, `제${episode}편`, `第${episode}集`, `エピソード${episode}`, `episodio ${episode}`]) {
      assert.deepEqual(searchContent(index, query).map(item => item.href), [`/academy/${guide}#video-${String(episode).padStart(2, '0')}`], query);
    }
  }
  assert.deepEqual(searchContent(index, '9편'), [], 'an unpublished episode is never inferred from the next number');
  assert.deepEqual(searchContent(index, 'EP07 Token').map(item => [item.title, item.href]), [['오디세이의 AI 사업은 어디까지 확장될까요? | EP.07', '/academy/07#video-07']]);
  assert.deepEqual(searchContent(index, '5편 staking'), [], 'topic and episode conditions remain conjunctive');
});

test('Korean part aliases keep full original episode highlight ranges and exact number boundaries', () => {
  const mapped = normalizeQueryWithOffsets('👩‍💻 제３편 스테이킹');
  assert.ok(mapped);
  assert.equal(mapped.text, 'episode3 staking');
  assert.ok(mapped.offsets.slice(0, 8).every(range => '👩‍💻 제３편 스테이킹'.slice(range.start, range.end) === '제３편'));
  assert.equal(matchesQuery('EP.30 ODS', '3편'), false);
});


test('supplementary episode aliases resolve only the published supplement and preserve exact offsets', () => {
  const index = createSearchIndex({ guides: [], faqs: [], lessons });
  const aliases = ['EP.05-1', 'EP5-1', '5-1편', '제5-1편', '第5-1集', 'エピソード5-1', 'episodio 5-1', 'ＥＰ．０５－１'];
  for (const label of aliases) {
    assert.equal(normalizeQuery(label), 'episode5part1', label);
    assert.deepEqual(searchContent(index, label).map(item => item.href), ['/academy/06#video-05-1'], label);
  }
  for (const label of ['EP05-2', 'EP51', 'EP05-10']) assert.deepEqual(searchContent(index, label), [], label);
  assert.deepEqual(searchContent(index, 'EP05').map(item => item.href), ['/academy/06#video-05']);
  assert.equal(matchesQuery('EP.05 1 VIP', 'EP05-1'), false);
  assert.equal(matchesQuery('EP.05-10 VIP', 'EP05-1'), false);
  const source = '영상 ＥＰ．０５－１ 안내';
  const mapped = normalizeQueryWithOffsets(source)!;
  assert.ok(mapped);
  const start = mapped.text.indexOf('episode5part1');
  assert.ok(mapped.offsets.slice(start, start + 13).every(range => source.slice(range.start, range.end) === 'ＥＰ．０５－１'));
});
