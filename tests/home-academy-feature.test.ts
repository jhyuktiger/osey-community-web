import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { translateData, translateSource } from '../scripts/localize-source.mjs';
import type { SiteLocale } from '../src/i18n/locales.ts';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
type State = { lastVisitedId: string | null; context?: unknown; readIds: string[]; storageAvailable?: boolean };

async function homeFixture(locale: SiteLocale = 'ko') {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  let state: State = { lastVisitedId: null, readIds: [] };
  const cache = new Map<string, Record<string, unknown>>();
  // These independent home regions do not select the reading destination.
  const independent: Record<string, string[]> = {
    'latest-academy-video-link.tsx': ['LatestAcademyVideoLink'],
    'home-search.tsx': ['HomeSearch'], 'home-journey.tsx': ['HomeJourney', 'HomeJourneyWord'],
    'academy-video-shortcuts.tsx': ['AcademyRecentVideoLink'], 'presence-status.tsx': ['PresenceStatus'],
    'published-video-list.tsx': ['PublishedVideoList'],
    'community-contact.tsx': ['CommunityContact'],
    'site-help-video.tsx': ['SiteHelpVideo', 'SiteHelpVideoLauncher'],
  };
  const load = (file: string): Record<string, unknown> => {
    if (file.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => String(key) }) };
    if (cache.has(file)) return cache.get(file)!;
    if (file.endsWith('/use-academy-resume.ts')) return { useAcademyResume: () => ({ ...state, storageAvailable: state.storageAvailable !== false }) };
    if (file.endsWith('/use-reading-progress.ts')) return { useReadingProgress: () => ({ readIds: state.readIds, storageAvailable: state.storageAvailable !== false }) };
    if (path.basename(file) === 'site-help-video.tsx') return { SiteHelpVideo: ({ children }: { children: import('react').ReactNode }) => children, SiteHelpVideoLauncher: () => null };
    if (independent[path.basename(file)]) return Object.fromEntries(independent[path.basename(file)].map(name => [name, () => null]));
    const source = readFileSync(file, 'utf8');
    if (file.endsWith('.json')) return (locale === 'ko' ? JSON.parse(source) : translateData(JSON.parse(source), locale, dictionary)) as Record<string, unknown>;
    const relative = path.relative(root, file);
    const translated = relative.startsWith('src/i18n/') ? source : translateSource(source, { locale, file: relative, dictionary });
    const { code } = transformSync(translated, {
      filename: file,
      jsc: { parser: { syntax: 'typescript', tsx: file.endsWith('.tsx') }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
      module: { type: 'commonjs' },
    });
    const module = { exports: {} as Record<string, unknown> };
    cache.set(file, module.exports);
    vm.runInNewContext(code, { URL, URLSearchParams, process, module, exports: module.exports, require: (id: string) => {
      if (id === 'next/navigation') return { usePathname: () => locale === 'ko' ? '/' : `/${locale}`, useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: () => { throw new Error('SSR cannot navigate'); } }) };
      if (!id.startsWith('@/') && !id.startsWith('.')) return require(id);
      const target = id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : path.resolve(path.dirname(file), id);
      const resolved = [target, `${target}.tsx`, `${target}.ts`].find(candidate => existsSync(candidate));
      assert.ok(resolved, `Resolve real home reading dependency ${id}`);
      return load(resolved);
    } });
    return module.exports;
  };
  const Home = load(path.join(root, 'src/app/page.tsx')).default as ComponentType;
  const renderComponent = (relative: string, name: string, props: Record<string, unknown> = {}) => {
    const Component = load(path.join(root, relative))[name] as ComponentType<Record<string, unknown>>;
    return renderToStaticMarkup(createElement(Component, props));
  };
  return Object.assign((next: State) => {
    state = next;
    const html = renderToStaticMarkup(createElement(Home));
    const feature = html.match(/<a\b[^>]*class="[^"]*hero-feature[^"]*"[^>]*>[\s\S]*?<\/a>/)?.[0];
    assert.ok(feature, 'The initial HTML contains the existing large Academy link');
    const primary = html.match(/<a\b[^>]*data-home-primary-learning[^>]*>[\s\S]*?<\/a>/)?.[0];
    assert.ok(primary, 'The actual Home view renders the primary learning action');
    const recent = html.match(/<a\b[^>]*class="[^"]*home-recent-learning[^"]*"[^>]*>[\s\S]*?<\/a>/)?.[0];
    assert.equal(recent, undefined, 'Reading continuation is unified into the primary action in every state');
    return { html, feature, primary, recent };
  }, { renderComponent });
}

test('the existing large home card and primary action agree on the selected introductory destination', async () => {
  const render = await homeFixture();
  for (const [lastVisitedId, readIds, target, step, episode] of [
    ['01', ['01'], '02', '2/3', '06'], ['02', ['01', '02'], '05', '3/3', '02'],
  ] as const) {
    const { feature, primary } = render({ lastVisitedId, readIds: [...readIds], context: { id: lastVisitedId, topic: 'overview' } });
    assert.ok(feature.includes(`href="/academy/${target}?learning=overview#lesson-summary"`));
    assert.ok(primary.includes(`href="/academy/${target}?learning=overview#lesson-summary"`));
    assert.ok(feature.includes(`입문 ${step}`));
    assert.ok(feature.includes(`EP.${episode}`), 'Video identity follows the selected lesson rather than its path position');
  }
});

test('fresh and unavailable-storage home keep the first lesson and approved still image without loading motion in server HTML', async () => {
  const render = await homeFixture();
  for (const storageAvailable of [true, false]) {
    const { feature, primary, recent } = render({ lastVisitedId: null, readIds: [], storageAvailable });
    assert.ok(feature.includes('href="/academy/01?learning=overview#lesson-summary"'));
    assert.ok(primary.includes('href="/academy/01?learning=overview#lesson-summary"'));
    assert.ok(primary.includes('입문 3편 시작'));
    assert.ok(feature.includes('오디세이, 어떤 프로젝트인가요?'));
    assert.ok(feature.includes('한 손을 펼쳐 학습을 안내하는 오세이'));
    assert.equal((feature.match(/<img\b/g) ?? []).length, 1);
    assert.match(feature, /osey-home-academy-v3(?:\.webp|%2Ewebp)/);
    assert.doesNotMatch(feature, /osey-academy-guide-seal-v2/);
    assert.doesNotMatch(feature, /<video\b|osey-home-academy-v3-loop\.mp4/);
    assert.doesNotMatch(feature, /<(?:button|input|select|textarea)\b/, 'The learning link has no nested interactive controls');
    assert.equal(recent, undefined);
  }
  const inMemory = render({ lastVisitedId: '04', readIds: ['01'], storageAvailable: false });
  assert.ok(inMemory.feature.includes('href="/academy/04#lesson-summary"'));
  assert.ok(inMemory.primary.includes('href="/academy/04#lesson-summary"'));
  assert.ok(inMemory.primary.includes('이어 읽기'));
});

test('portrait variants keep the new home still separate from the approved Academy and Bitcoin images', async () => {
  const render = await homeFixture();
  for (const [variant, source] of [
    ['home', 'osey-home-academy-v3.webp'],
    ['academy', 'osey-academy-guide-seal-v2.webp'],
    ['bitcoin', 'osey-academy-bitcoin-v2.webp'],
  ]) {
    const html = render.renderComponent('src/components/osey-feature-image.tsx', 'OseyPortraitImage', { variant });
    assert.equal((html.match(/<img\b/g) ?? []).length, 1, variant);
    assert.ok(html.includes(source), `${variant} selects its own approved source`);
    assert.ok(html.includes('alt="한 손을 펼쳐 학습을 안내하는 오세이"'));
  }
});

test('static home portrait sizes never replace the Academy or Bitcoin source mappings', async () => {
  const { default: imageLoader } = await import('../src/lib/static-image-loader.ts');
  for (const [src, width, expected] of [
    ['/brand/osey-home-academy-v3.webp', 320, '/brand/static/osey-home-academy-v3-640.webp'],
    ['/brand/osey-home-academy-v3.webp', 640, '/brand/static/osey-home-academy-v3-640.webp'],
    ['/brand/osey-home-academy-v3.webp', 641, '/brand/static/osey-home-academy-v3-1086.webp'],
    ['/brand/osey-home-academy-v3.webp', 1920, '/brand/static/osey-home-academy-v3-1086.webp'],
    ['/brand/osey-academy-guide-seal-v2.webp', 640, '/brand/static/osey-academy-guide-seal-v2-640.webp'],
    ['/brand/osey-academy-guide-seal-v2.webp', 1086, '/brand/static/osey-academy-guide-seal-v2-1086.webp'],
    ['/brand/osey-academy-bitcoin-v2.webp', 640, '/brand/static/osey-academy-bitcoin-v2-640.webp'],
    ['/brand/osey-academy-bitcoin-v2.webp', 1086, '/brand/static/osey-academy-bitcoin-v2-1086.webp'],
  ] as const) assert.equal(imageLoader({ src, width }), expected);
});

test('motion controls expose the matching pause and play action in all seven languages', async () => {
  for (const [locale, pause, play] of [
    ['ko', '오세이 사진 움직임 일시 정지', '오세이 사진 움직임 재생'],
    ['en', 'Pause OSEY portrait animation', 'Play OSEY portrait animation'],
    ['zh-CN', '暂停 OSEY 人像动画', '播放 OSEY 人像动画'],
    ['ja', 'OSEYのポートレートの動きを一時停止', 'OSEYのポートレートの動きを再生'],
    ['es', 'Pausar la animación del retrato de OSEY', 'Reproducir la animación del retrato de OSEY'],
    ['id', 'Jeda animasi potret OSEY', 'Putar animasi potret OSEY'],
    ['vi', 'Tạm dừng chuyển động của ảnh OSEY', 'Phát chuyển động của ảnh OSEY'],
  ] as const) {
    const render = await homeFixture(locale);
    for (const [paused, label] of [[false, pause], [true, play]] as const) {
      const motion = {
        wrapperRef: { current: null }, frameRef: { current: null }, videoRef: { current: null },
        videoId: 'portrait-motion', canLoad: true, paused, ready: true, position: { top: 20, right: 12 },
        fail() {}, onPlaying() {}, onEmptied() {}, toggle() {},
      };
      const html = render.renderComponent('src/components/home-portrait-motion.tsx', 'HomePortraitMotionControl', { motion, locale });
      assert.match(html, /<button\b[^>]*type="button"/);
      assert.ok(html.includes(`aria-label="${label}"`), `${locale}: correct available action`);
      assert.ok(html.includes('aria-controls="portrait-motion"'));
      assert.doesNotMatch(html, /<a\b|<img\b/);
    }
  }
});

test('home guide and completion cards have accurate destinations without stale lesson video metadata', async () => {
  const render = await homeFixture();
  const guide = render({ lastVisitedId: '05', readIds: ['05'], context: { id: '05', topic: 'nodes' } });
  assert.ok(guide.feature.includes('href="/guides/node-basics?learning=nodes"'));
  assert.ok(guide.primary.includes('href="/guides/node-basics?learning=nodes"'));
  assert.doesNotMatch(guide.feature, /data-home-video-episode|id="home-video-language"/);
  const completed = render({ lastVisitedId: '05', readIds: ['01', '02', '05'], context: { id: '05', topic: 'overview' } });
  assert.ok(completed.feature.includes('href="/start#participation-checklist"'));
  assert.ok(completed.primary.includes('href="/start#participation-checklist"'));
  assert.ok(completed.primary.includes('참여 조건 확인'));
  const allRead = render({ lastVisitedId: '08', readIds: ['01', '02', '03', '04', '05', '06', '07', '08'] });
  assert.ok(allRead.feature.includes('href="/academy"'));
  assert.ok(allRead.primary.includes('href="/academy"'));
  assert.ok(allRead.primary.includes('전체 과정 보기'));
  assert.doesNotMatch(allRead.primary, /\/academy\/09/);
  assert.doesNotMatch(allRead.feature, /data-home-video-episode|id="home-video-language"/);
});

test('all seven generated homes keep native labels and exactly one locale prefix in selected links', async () => {
  for (const [locale, introductory] of [['ko', '입문'], ['en', 'Introduction'], ['zh-CN', '入门'], ['ja', '入門'], ['es', 'Introducción'], ['id', 'Pengantar'], ['vi', 'Nhập môn']] as const) {
    const render = await homeFixture(locale);
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    const { html, feature, primary } = render({ lastVisitedId: '01', readIds: ['01'], context: { id: '01', topic: 'overview' } });
    const courseChoices = html.match(/<section id="home-learning"[\s\S]*?<\/section>/)?.[0];
    assert.ok(courseChoices, `${locale}: course choices and supporting links are rendered`);
    const destinations = [...courseChoices.matchAll(/href="([^"]+)"/g)].map(link => link[1]);
    assert.equal(destinations.filter(href => href === `${prefix}/academy`).length, 1, `${locale}: course choices offer one Academy link`);
    assert.ok(feature.includes(`href="${prefix}/academy/02?learning=overview#lesson-summary"`), locale);
    assert.ok(primary.includes(`href="${prefix}/academy/02?learning=overview#lesson-summary"`), locale);
    assert.ok(feature.includes(`${introductory} 2/3`), locale);
    if (locale !== 'ko') { assert.doesNotMatch(feature, /[가-힣]/); assert.doesNotMatch(primary, /[가-힣]/); }
    for (const [state, href] of [
      [{ lastVisitedId: null, readIds: [] }, '/academy/01?learning=overview#lesson-summary'],
      [{ lastVisitedId: null, readIds: [], storageAvailable: false }, '/academy/01?learning=overview#lesson-summary'],
      [{ lastVisitedId: '04', readIds: ['01'] }, '/academy/04#lesson-summary'],
      [{ lastVisitedId: '05', readIds: ['05'], context: { id: '05', topic: 'nodes' } }, '/guides/node-basics?learning=nodes'],
      [{ lastVisitedId: '05', readIds: ['01', '02', '05'], context: { id: '05', topic: 'overview' } }, '/start#participation-checklist'],
      [{ lastVisitedId: '08', readIds: ['01', '02', '03', '04', '05', '06', '07', '08'] }, '/academy'],
    ] satisfies [State, string][]) {
      const selected = render(state);
      for (const link of [selected.primary, selected.feature]) {
        assert.ok(link.includes(`href="${prefix}${href}"`), `${locale}: ${href}`);
        if (locale !== 'ko') assert.doesNotMatch(link, /[가-힣]/);
      }
    }
  }
});

test('learning miniatures and intro links use real destinations and saved readings in every locale', async () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) {
    const render = await homeFixture(locale);
    const prefix = locale === 'ko' ? '' : '/' + locale;
    const atlas = () => render.renderComponent('src/components/academy-atlas.tsx', 'AcademyAtlas', { locale });
    for (const [index, id] of ['01','02','05'].entries()) {
      const { feature } = render({ lastVisitedId: id, context: { id, topic: 'overview' }, readIds: ['01','02'].slice(0,index) });
      const view = atlas();
      assert.ok(feature.includes('/voyage/book-' + (index+1) + '.webp'));
      assert.ok(view.includes('/voyage/atlas-' + (index+1) + '.webp'));
      assert.equal((view.match(/data-read="true"/g) ?? []).length,index);
      const steps = [...view.matchAll(/<a [^>]*data-route-stop="(\d)"[^>]*>/g)];
      assert.deepEqual(steps.map(([tag]) => tag.match(/href="([^"]+)"/)?.[1]),
        ['01','02','05'].map(target => prefix + '/academy/' + target + '?learning=overview#lesson-summary'));
      assert.ok(steps[index][0].includes('aria-current="step"'));
      assert.equal(steps.filter(([tag]) => tag.includes('aria-current=')).length,1);
      if (locale !== 'ko') assert.doesNotMatch(view, /[가-힣]/u);
    }
    render({ lastVisitedId:'05', context:{ id:'05',topic:'nodes' }, readIds:['05'] });
    assert.doesNotMatch(atlas(), /data-intro-route/);
    render({ lastVisitedId:'05', context:{ id:'05',topic:'overview' }, readIds:['01','02','05'] });
    assert.doesNotMatch(atlas(), /data-intro-route/);
  }
});
