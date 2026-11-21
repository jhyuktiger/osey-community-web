import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { lessons } from '../src/data/academy.ts';
import { bitcoinCourseTitle, bitcoinLessons, bitcoinResources } from '../src/data/bitcoin-academy.ts';
import type { SearchResult } from '../src/lib/global-search.ts';
import { foreignLocales, translateData, translateSource } from '../scripts/localize-source.mjs';

test('all six localized Bitcoin indexes retain course identity, reading anchors and original source metadata', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'osey-bitcoin-search-'));
  const sources = [
    'src/lib/global-search.ts', 'src/lib/academy-search.ts', 'src/data/stockfi.ts', 'src/lib/search.ts', 'src/lib/academy-videos.ts', 'src/lib/safety.ts',
    'src/data/beginner-learning-summary.ts', 'src/data/node-learning-summary.ts', 'src/data/glossary.ts',
    'src/data/bitcoin-academy.ts', 'src/data/site-help-videos.ts', 'src/i18n/search-intents.ts', 'src/i18n/search-normalization.ts', 'src/i18n/site-help-entry.ts', 'src/i18n/osey-game.ts', 'src/i18n/moonlight-search.ts', 'src/i18n/dubai-summit.ts', 'src/i18n/site-help-current-guide.ts',
  ];
  try {
    for (const locale of foreignLocales) {
      const dictionary = JSON.parse(readFileSync(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'));
      for (const file of sources) {
        const target = join(directory, locale, file);
        await mkdir(dirname(target), { recursive: true });
        const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
        await writeFile(target, file.startsWith('src/i18n/') ? source : translateSource(source, { locale, file, dictionary }));
      }
      const model = await import(pathToFileURL(join(directory, locale, 'src/lib/global-search.ts')).href);
      const translated = translateData({ lessons, bitcoinLessons, bitcoinResources }, locale, dictionary) as {
        lessons: typeof lessons; bitcoinLessons: typeof bitcoinLessons; bitcoinResources: typeof bitcoinResources;
      };
      const index = model.createSearchIndex({ guides: [], faqs: [], ...translated });
      const orderLabel = { en: 'lesson', 'zh-CN': '第', ja: '第', es: 'lección', id: 'pelajaran', vi: 'bài' }[locale as 'en' | 'zh-CN' | 'ja' | 'es' | 'id' | 'vi'];
      for (const [position, lesson] of translated.bitcoinLessons.entries()) {
        const result = model.searchContent(index, lesson.title).find((item: SearchResult) => item.id === lesson.id);
        assert.ok(result, `${locale}: ${lesson.id}`);
        assert.equal(result.href, `/${locale}/academy/bitcoin/${lesson.slug}#bitcoin-summary`);
        assert.equal(result.courseLabel, dictionary[bitcoinCourseTitle]);
        assert.equal(result.videoHref, undefined);
        assert.equal(result.videoEpisode, undefined);
        assert.doesNotMatch(result.title, /[가-힣]/);
        const original = bitcoinLessons.find(item => item.id === lesson.id)!;
        assert.equal(lesson.minutes, original.minutes);
        assert.equal(lesson.check.correct, original.check.correct);
        assert.deepEqual(lesson.sourceIds, original.sourceIds);
        assert.deepEqual(model.searchContent(index, `${dictionary[bitcoinCourseTitle]} ${position + 1}편`).map((item: SearchResult) => item.href), [`/${locale}/academy/bitcoin/${lesson.slug}#bitcoin-summary`]);
        const localOrder = orderLabel === '第' ? `第${position + 1}${locale === 'ja' ? '編' : '篇'}` : `${orderLabel} ${position + 1}`;
        for (const query of [`${dictionary[bitcoinCourseTitle]} ${localOrder}`, `비트코인 ${position + 1}편`]) {
          assert.deepEqual(model.searchContent(index, query).map((item: SearchResult) => item.href), [`/${locale}/academy/bitcoin/${lesson.slug}#bitcoin-summary`], `${locale}: ${query}`);
        }
      }
      assert.deepEqual(model.searchContent(index, 'EP.02').map((item: SearchResult) => item.href), [`/${locale}/academy/05#video-02`]);
      assert.deepEqual(translated.bitcoinResources.map((item: { id: string; url: string; checkedAt: string }) => [item.id, item.url, item.checkedAt]), bitcoinResources.map(item => [item.id, item.url, item.checkedAt]));
      assert.ok(model.searchContent(index, '').some((item: SearchResult) => item.id === 'page-bitcoin-resources' && item.href === `/${locale}/academy/bitcoin/resources`));
      const moonlight = {
        en: ['Moonlight Beach', 'beach'], 'zh-CN': ['月光星沙', '海滩'], ja: ['月明かりの星砂', '浜辺'],
        es: ['Playa a la luz de la luna', 'playa'], id: ['Pantai Cahaya Bulan', 'pantai'], vi: ['Bãi biển Ánh Trăng', 'bãi biển'],
      }[locale as 'en' | 'zh-CN' | 'ja' | 'es' | 'id' | 'vi']!;
      for (const query of [...moonlight, '달빛별모래']) {
        const result = model.searchContent(index, query).find((item: SearchResult) => item.id === 'page-moonlight');
        assert.ok(result, `${locale}: ${query}`);
        assert.equal(result.title, moonlight[0]);
        assert.equal(result.href, '/sea', 'the site locale must not invent a beach language route or parameter');
        assert.doesNotMatch(result.description, /[가-힣]/u);
      }
    }
  } finally { await rm(directory, { recursive: true, force: true }); }
});
