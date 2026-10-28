import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { beginnerLearningSummaries, type BeginnerLearningSummaryCopy } from '../src/data/beginner-learning-summary.ts';
import { translateData, translateSource } from '../scripts/localize-source.mjs';

// Catch introductions that flatten distinct product roles or turn an unresolved
// source difference, growth target or proposed merger into an achieved fact.
test('07 explains user service and computer resources before preserving the unresolved Token scopes', () => {
  const summary = beginnerLearningSummaries['07'];
  assert.ok(summary, '07 needs its plain opening');
  assert.match(summary.title, /OneAI.*GPU.*Token/u);
  assert.match(summary.answer, /OneAI[^.]*사람[^.]*AI 서비스/u);
  assert.match(summary.answer, /GPU[^.]*컴퓨터 자원[^.]*구상/u);
  assert.match(summary.example, /문서[^.]*번역[^.]*OneAI/u);
  assert.match(summary.example, /지금[^.]*뜻은 아닙니다/u);
  assert.match(summary.scope, /V5[^.]*Token[^.]*AI 모델 API/u);
  assert.match(summary.scope, /V5 기반 설명[^.]*Token[^.]*풀이/u, 'the API meaning is an interpretation based on V5');
  assert.doesNotMatch(summary.scope, /V5는[^.]*설명합니다/u, 'do not turn that interpretation into a direct V5 statement');
  assert.match(summary.scope, /본사 Q&A[^.]*2026년 10월[^.]*제4장 1번[^.]*7쪽[^.]*생태계[^.]*유통/u);
  assert.match(summary.scope, /범위[^.]*확인/u);
  assert.doesNotMatch(Object.values(summary).join(' '), /ODS 거래소입니다|ODS 거래소가 아닙니다|운영 중입니다/u);
});

const interpretation = {
    en: /interpretation based on V5[^.]*Token[^.]*API/u,
    'zh-CN': /基于 V5 的解读[^。]*Token[^。]*API/u,
    ja: /V5に基づく解釈[^。]*Token[^。]*API/u,
    es: /interpretación basada en V5[^.]*Token[^.]*API/u,
    id: /penafsiran berdasarkan V5[^.]*Token[^.]*API/u,
    vi: /cách diễn giải dựa trên V5[^.]*Token[^.]*API/u,
};
for (const [locale, qualifier] of Object.entries(interpretation)) {
  test(`${locale} 07 scope qualifies the API meaning as a V5-based interpretation`, async () => {
    const dictionary = JSON.parse(await readFile(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'));
    const localized = translateData(beginnerLearningSummaries['07'], locale, dictionary) as BeginnerLearningSummaryCopy;
    assert.match(localized.scope, qualifier, locale);
  });
}

test('08 separates measurable targets and merger plans from results and separately checked share rights', () => {
  const summary = beginnerLearningSummaries['08'];
  assert.ok(summary, '08 needs its plain opening');
  assert.match(summary.answer, /FBAC[^.]*합병[^.]*상장[^.]*계획/u);
  assert.match(summary.answer, /목표[^.]*현재[^.]*매출[^.]*뜻하지 않습니다/u);
  assert.match(summary.example, /500만[^.]*목표[^.]*지금 500만[^.]*아닙니다/u);
  assert.match(summary.scope, /2026~2028[^.]*FBAC·SPAC/u);
  assert.match(summary.scope, /실제 출시[^.]*이용자[^.]*매출[^.]*승인 상태[^.]*확인/u);
  assert.match(summary.scope, /주식 소유권[^.]*지급[^.]*대상 법인[^.]*계약상 권리[^.]*별도로 확인/u);
});

test('all six compiled locales retain 07/08 fields and source terms with no untranslated Korean', async () => {
  const source = await readFile(new URL('../src/data/beginner-learning-summary.ts', import.meta.url), 'utf8');
  for (const locale of ['en', 'zh-CN', 'ja', 'es', 'id', 'vi']) {
    const dictionary = JSON.parse(await readFile(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'));
    // Exercise the same fail-closed compiler used by the production locale build.
    const compiled = translateSource(source, { locale, file: 'src/data/beginner-learning-summary.ts', dictionary });
    assert.doesNotMatch(compiled, /[가-힣]/u, locale);
    for (const id of ['07', '08']) {
      assert.ok(beginnerLearningSummaries[id], `${locale}/${id}: plain opening exists`);
      const localized = translateData(beginnerLearningSummaries[id], locale, dictionary) as BeginnerLearningSummaryCopy;
      assert.deepEqual(Object.keys(localized), ['title', 'answer', 'example', 'scope']);
      for (const value of Object.values(localized)) assert.ok(typeof value === 'string' && value.trim(), `${locale}/${id}`);
      if (id === '07') {
        assert.match(localized.answer, /OneAI/u, locale);
        assert.match(localized.answer, /GPU/u, locale);
        assert.match(localized.scope, /V5.*Token.*API/u, locale);
        assert.match(localized.scope, /2026/u, locale);
      } else {
        assert.match(localized.answer, /FBAC/u, locale);
        assert.match(localized.scope, /2026.*2028.*FBAC.*SPAC/u, locale);
      }
    }
  }
});
