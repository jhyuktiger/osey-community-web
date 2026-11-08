import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { translateData, translateSource } from '../scripts/localize-source.mjs';
import type { SiteLocale } from '../src/i18n/locales.ts';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
type Page = (props: { params: Promise<{ id: string }> }) => Promise<ReturnType<typeof createElement>>;

async function completionFixture(locale: SiteLocale = 'ko') {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  const state = { pathname: '', search: '', readIds: [] as string[], storageAvailable: true, suspended: false };
  const cache = new Map<string, Record<string, unknown>>();
  const load = (file: string): Record<string, unknown> => {
    if (file.endsWith('.css')) return {};
    if (file.endsWith('.json')) {
      const data = JSON.parse(readFileSync(file, 'utf8'));
      return { __esModule: true, default: locale === 'ko' ? data : translateData(data, locale, dictionary) };
    }
    if (cache.has(file)) return cache.get(file)!;
    const relative = path.relative(root, file);
    const source = readFileSync(file, 'utf8');
    const translated = relative.startsWith('src/i18n/') ? source : translateSource(source, { locale, file: relative, dictionary });
    const { code } = transformSync(translated, {
      filename: file,
      jsc: { parser: { syntax: 'typescript', tsx: file.endsWith('.tsx') }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
      module: { type: 'commonjs' },
    });
    const module = { exports: {} as Record<string, unknown> };
    cache.set(file, module.exports);
    vm.runInNewContext(code, { URL, URLSearchParams, module, exports: module.exports, require: (id: string) => {
      // Supply URL and persisted state only. The page, completion UI, content,
      // localization and path validation all remain the production code.
      if (id === 'next/navigation') return {
        usePathname: () => state.pathname,
        useSearchParams: () => { if (state.suspended) throw new Promise(() => {}); return new URLSearchParams(state.search); },
        useRouter: () => ({ push() {} }),
        notFound: () => { throw new Error('Unexpected missing lesson'); },
      };
      if (id === './use-reading-progress') return { useReadingProgress: () => ({ readIds: state.readIds, storageAvailable: state.storageAvailable, toggleRead() {} }) };
      if (!id.startsWith('@/') && !id.startsWith('.')) return require(id);
      const target = id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : path.resolve(path.dirname(file), id);
      const resolved = [target, `${target}.tsx`, `${target}.ts`].find(candidate => existsSync(candidate));
      assert.ok(resolved, `Resolve real completion dependency ${id}`);
      return load(resolved);
    } });
    return module.exports;
  };
  const Page = load(path.join(root, 'src/app/academy/[id]/page.tsx')).default as Page;
  return {
    async render(id: string, search = 'learning=overview', read = true, storageAvailable = true, suspended = false, pathname = `${locale === 'ko' ? '' : `/${locale}`}/academy/${id}`) {
      Object.assign(state, { pathname, search, readIds: read ? [id] : [], storageAvailable, suspended });
      return renderToStaticMarkup(await Page({ params: Promise.resolve({ id }) }));
    },
  };
}

const progress = (html: string) => html.match(/<div class="reading-progress">([\s\S]*?)<\/article>/)?.[1] ?? '';
const completion = (html: string) => progress(html).match(/<a\b[^>]*data-learning-path-completion[^>]*>[\s\S]*?<\/a>/)?.[0];
const text = (html: string) => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '');

// Leaving completion empty for selected paths, using ordinary 02→03 order,
// or showing the terminal paragraph/full footer here would fail this contract.
test('a marked overview lesson offers its actual next explanation or checklist beside the manual read toggle', async () => {
  const fixture = await completionFixture();
  for (const [id, destination, label] of [
    ['01', '/academy/02?learning=overview#lesson-summary', 'OneAI, 어떤 서비스를 이용할 수 있을까요?'],
    ['02', '/academy/05?learning=overview#lesson-summary', '노드, 도대체 뭘 사는 걸까요?'],
    ['05', '/start#participation-checklist', '참여 전 확인 목록 보기'],
  ]) {
    const html = await fixture.render(id);
    const action = completion(html);
    assert.ok(action, `${id}: a contextual next action follows the read toggle`);
    assert.ok(action.includes(`href="${destination}"`), action);
    assert.ok(text(action).includes(label));
    assert.equal((progress(html).match(/data-learning-path-completion/g) ?? []).length, 1);
    assert.doesNotMatch(progress(html), /다음 미완료 학습|data-learning-path-more|프로젝트와 OneAI 구상, 노드 조건의 안내는 여기까지/);
    assert.match(html, /data-learning-path="overview"/, 'The full footer remains available');
    if (id === '05') assert.match(html, /data-learning-path-more/);
  }
});

test('specialist lesson completion follows the next guide with its content title', async () => {
  const fixture = await completionFixture();
  const html = await fixture.render('05', 'learning=nodes');
  const action = completion(html);
  assert.ok(action);
  assert.match(action, /href="\/guides\/node-basics\?learning=nodes"/);
  assert.match(action, /data-learning-path-completion="nodes"/);
  assert.ok(text(action).includes('네 가지 노드 비교'));
  assert.doesNotMatch(progress(html), /다음 미완료 학습/);
});

test('unmarking hides the contextual action and blocked storage still offers it with the honest temporary-state note', async () => {
  const fixture = await completionFixture();
  assert.ok(completion(await fixture.render('01')));
  assert.equal(completion(await fixture.render('01', 'learning=overview', false)), undefined);
  const blocked = await fixture.render('01', 'learning=overview', true, false);
  assert.ok(completion(blocked));
  assert.ok(progress(blocked).includes('저장 공간을 사용할 수 없어 현재 화면에서만 체크가 유지됩니다.'));
  assert.doesNotMatch(progress(blocked), /학습 체크는 이 기기에만 저장됩니다|시청 완료|8편.*모두/);
});

test('ordinary malformed duplicate wrong-topic and mismatched-locale contexts keep generic continuation and validated library return', async () => {
  const fixture = await completionFixture();
  for (const query of ['', 'learning=unknown', 'learning=overview&learning=overview', 'learning=overview&learning=nodes', 'learning=overview%00', 'learning=nodes']) {
    const html = await fixture.render('01', `${query}${query ? '&' : ''}from=%2Facademy%3Fq%3Dnode`);
    assert.equal(completion(html), undefined, query);
    assert.ok(progress(html).includes('다음 미완료 학습'));
    assert.match(progress(html), /href="\/academy\/02\?from=%2Facademy%3Fq%3Dnode#lesson-summary"/);
  }
  const mismatch = await fixture.render('01', 'learning=overview', true, true, false, '/en/academy/01');
  assert.equal(completion(mismatch), undefined);
  assert.match(progress(mismatch), /다음 미완료 학습/);
  assert.equal(completion(await fixture.render('01', 'learning=overview', true, true, true)), undefined, 'Suspended URL data cannot invent a path action');
});

test('all seven generated pages use existing localized next labels, content titles and terminal destinations', async () => {
  for (const [locale, nextLabel, finishLabel] of [
    ['ko', '다음 설명', '참여 전 확인 목록 보기'],
    ['en', 'Next explanation', 'Review the participation checklist'],
    ['zh-CN', '下一个说明', '查看参与前确认清单'],
    ['ja', '次の説明', '参加前の確認リストを見る'],
    ['es', 'Siguiente explicación', 'Revisar la lista antes de participar'],
    ['id', 'Penjelasan berikutnya', 'Lihat daftar periksa sebelum berpartisipasi'],
    ['vi', 'Giải thích tiếp theo', 'Xem danh sách kiểm tra trước khi tham gia'],
  ] as const) {
    const fixture = await completionFixture(locale);
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    const first = await fixture.render('01');
    assert.ok(progress(first).includes(nextLabel), `${locale}: next explanation label`);
    const action = completion(first);
    assert.ok(action, `${locale}: next action`);
    assert.ok(action.includes(`href="${prefix}/academy/02?learning=overview#lesson-summary"`));
    assert.ok(text(action).includes('OneAI'), `${locale}: actual next content title`);
    const last = completion(await fixture.render('05'));
    assert.ok(last, `${locale}: terminal action`);
    assert.ok(last.includes(`href="${prefix}/start#participation-checklist"`));
    assert.ok(text(last).includes(finishLabel), `${locale}: localized checklist label`);
    const node = completion(await fixture.render('05', 'learning=nodes'));
    assert.ok(node?.includes(`href="${prefix}/guides/node-basics?learning=nodes"`));
    if (locale !== 'ko') for (const value of [action, last, node]) assert.doesNotMatch(text(value ?? ''), /[가-힣]/, locale);
  }
});
