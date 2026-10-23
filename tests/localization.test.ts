import test from 'node:test';
import assert from 'node:assert/strict';
import { languageHref, languageAlternates } from '../src/i18n/locales.ts';
import { translateSource, translateData } from '../scripts/localize-source.mjs';

test('language switch preserves safe detail/query/hash and changes nested return path', () => {
  const result = languageHref('/en/academy/01?q=node&from=%2Fen%2Facademy%3Fq%3Dnode#summary', 'ja');
  const url = new URL(result, 'https://osey.app');
  assert.equal(url.pathname, '/ja/academy/01'); assert.equal(url.hash, '#summary');
  assert.equal(url.searchParams.get('q'), 'node');assert.equal(url.searchParams.get('from'), '/ja/academy?q=node');
  assert.equal(languageHref('/ja/guides/node-basics', 'ko'), '/guides/node-basics');
  assert.equal(languageHref('//evil.example/x', 'en'), '/en');
  assert.equal(languageHref('/en/academy?category=project', 'es'), '/es/academy');
});
test('language switch preserves guide topic filters directly and in detail return URLs', () => {
  assert.equal(languageHref('/guides?q=node&topic=nodes&sort=title&view=grid', 'en'), '/en/guides?q=node&topic=nodes&sort=title&view=grid');
  assert.equal(languageHref('/en/guides?topic=wallet', 'ko'), '/guides?topic=wallet');
  const detail = new URL(languageHref('/guides/node-basics?from=%2Fguides%3Fq%3Dnode%26topic%3Dnodes%26sort%3Dtitle%26view%3Dgrid', 'ja'), 'https://osey.app');
  assert.equal(detail.pathname, '/ja/guides/node-basics');
  assert.equal(detail.searchParams.get('from'), '/ja/guides?q=node&topic=nodes&sort=title&view=grid');
});
test('alternate URLs have Korean default and five explicit locales', () => {
  const links = languageAlternates('/zh-CN/guides/node-basics');
  assert.equal(links.ko, 'https://osey.app/guides/node-basics');assert.equal(links.en, 'https://osey.app/en/guides/node-basics');
  assert.equal(links['x-default'], links.ko); assert.equal(Object.keys(links).length, 7);
});
test('compiler translates text/attributes/templates without modifying IDs, assets or external links', () => {
  const source = 'const id="01"; const href=`/academy/${id}`; const back=/^\\/academy\\/(\\d{2})$/; const a=<a href="/" aria-label="홈">안내<span>{`${id}편`}</span></a>; const image="/brand/logo.png"; const official="https://www.odyssey.site/";';
  const actual = translateSource(source, { locale:'en', file:'src/components/demo.tsx', dictionary:{'홈':'Home','안내':'Guide','편':' lessons'} });
  assert.match(actual, /href=`\/en\/academy\/\$\{id\}`/);assert.match(actual, /href=\{"\/en"\}/);
  assert.match(actual, /aria-label=\{"Home"\}/);assert.match(actual, /\{"Guide"\}/);
  assert.match(actual, /id="01"/);assert.match(actual, /\/brand\/logo.png/);assert.match(actual, /https:\/\/www.odyssey.site\//);
  assert.match(actual, /\^\\\/en\\\/academy/);assert.match(actual,/lessons/);
});
test('compiler fails closed when a new source string has no translation', () => {
  assert.throws(()=>translateSource('const label="새 문구";', {locale:'en',file:'src/components/x.ts',dictionary:{}}), /새 문구/);
});
test('localized data preserves stable IDs, numeric financial values and source URLs', () => {
  assert.deepEqual(translateData({id:'node-1',title:'노드',rate:25,url:'https://www.odyssey.site/',related:'/nodes'},'ja',{'노드':'ノード'}), {id:'node-1',title:'ノード',rate:25,url:'https://www.odyssey.site/',related:'/ja/nodes'});
});
test('external URL safety and global robots rules are never prefixed', () => {
  const source='const root="/"; const path="/academy";';
  assert.equal(translateSource(source,{locale:'en',file:'src/lib/safety.ts',dictionary:{}}),source);
  assert.equal(translateSource(source,{locale:'en',file:'src/app/robots.ts',dictionary:{}}),source);
});
test('compiler rewrites Korean shared components importing relocated app CSS',()=>{
 const source='import styles from "@/app/nodes/nodes.module.css";';
 assert.match(translateSource(source,{locale:'ko',file:'src/components/nodes-panel.tsx',resolveImports:true}), /@\/app\/\(ko\)\/nodes\/nodes.module.css/);
});
test('search recognizes local and English node/wallet/staking terms across supported languages',async()=>{
 const {matchesQuery}=await import('../src/lib/search.ts');
 for(const label of ['节点','ノード','nodos','simpul'])assert.ok(matchesQuery(label,'node'),label);
 for(const label of ['钱包','ウォレット','billetera','dompet'])assert.ok(matchesQuery(label,'wallet'),label);
 for(const label of ['质押','ステーキング','staking'])assert.ok(matchesQuery(label,'스테이킹'),label);
});
test('learning count labels use natural word order and singular/plural spacing',async()=>{
 const {academyCountSummary,readingCountText}=await import('../src/i18n/count-labels.ts');
 assert.equal(academyCountSummary('ko',8,1),'학습 요약 8편 · 영상 1편 공개');
 assert.equal(academyCountSummary('en',8,1),'8 lesson summaries · 1 video available');
 assert.equal(academyCountSummary('es',8,2),'8 resúmenes · 2 vídeos publicados');
 assert.equal(readingCountText('en',1,8),'1/8 lessons read');
});
test('guide positions are locale-specific while shared learning/bookmark storage keys remain stable',()=>{
 const source='export const POSITION="odyssey-osey-guide-position-v1";';
 assert.match(translateSource(source,{locale:'es',file:'src/lib/guide-reading-position.ts'}),/odyssey-osey-guide-position-v1-es/);
 const keys='const read="odyssey-osey-reading-progress-v1";const save="odyssey-osey-saved-guides-v1";';
 assert.equal(translateSource(keys,{locale:'ja',file:'src/lib/reading-progress.ts'}),keys);
});
test('localized FAQ related-guide detection follows the localized guide route',async()=>{
 const fs=await import('node:fs/promises');const source=await fs.readFile('src/components/faq-panel.tsx','utf8');const dictionary=JSON.parse(await fs.readFile('src/i18n/messages/en.json','utf8'));
 const localized=translateSource(source,{locale:'en',file:'src/components/faq-panel.tsx',dictionary});
 assert.ok(localized.includes('"/en/guides/"')||localized.includes("'/en/guides/'"));
});

test('Latin UI count phrases separate numbers from the following words', async () => {
  const fs = await import('node:fs/promises');
  for (const locale of ['en', 'es', 'id']) {
    const dictionary = JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'));
    for (const template of [
      '선택한 ${count}종 비교 보기',
      '결과 ${count}개 보기',
      '제공된 원문 자료 ${count}개 보기',
      '같은 기준자료로 정리한 ${count}개 안내입니다. 단계와 주제를 함께 선택하세요.',
      '선택한 노드 ${count}종',
    ]) {
      const source = 'const label = `' + template + '`;';
      const compiled = translateSource(source, { locale, file: 'src/components/count-label.ts', dictionary });
      const label = Function('count', compiled + ';return label;')(4) as string;
      assert.match(label, /4\s+\p{L}/u, `${locale}: ${label}`);
      assert.doesNotMatch(label, /\d\p{L}/u, `${locale}: ${label}`);
    }
  }
});

test('analytics preference links remain in the selected language', () => {
  for (const locale of ['en', 'zh-CN', 'ja', 'es', 'id']) {
    const localized = translateSource('export const href="/analytics";', { locale, file: 'src/components/preferences.tsx' });
    assert.equal(Function(localized.replace('export ', '') + ';return href;')(), `/${locale}/analytics`);
  }
});
