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
  assert.match(summary.answer, /발표자료[^.]*OneAI[^.]*사용자[^.]*AI 서비스/u);
  assert.match(summary.answer, /GPU[^.]*컴퓨터 연산 자원[^.]*연결할 서비스/u);
  assert.equal(summary.example, undefined, 'do not repeat the same role definitions as an example');
  const detail = (summary.detailNotes || []).join(' ');
  assert.match(detail, /V5[^.]*Token[^.]*AI 모델 API/u);
  assert.match(detail, /V5 기반 설명[^.]*Token[^.]*풀이/u, 'the API meaning remains an interpretation based on V5');
  assert.doesNotMatch(detail, /V5는[^.]*설명합니다/u, 'do not turn that interpretation into a direct V5 statement');
  assert.match(detail, /본사 Q&A[^.]*2026년 10월[^.]*제4장 1번[^.]*7쪽[^.]*생태계[^.]*유통/u);
  assert.match(detail, /사업 계획[^.]*현재 서비스 제공 여부[^.]*뜻은 아닙니다/u);
  assert.match(summary.scope, /설명 범위가 다릅니다[^]*현재 제공 여부[^.]*확인/u);
  assert.doesNotMatch(Object.values(summary).join(' '), /ODS 거래소입니다|ODS 거래소가 아닙니다|운영 중입니다/u);
});

const interpretation = {
    en: /V5-based explanation interprets[^.]*Token[^.]*API/u,
    'zh-CN': /基于\s*V5\s*的解读[^。]*Token[^。]*API/u,
    ja: /V5に基づく解説[^。]*Token[^。]*API[^。]*解釈/u,
    es: /explicación basada en V5 interpreta[^.]*Token[^.]*API/u,
    id: /Penjelasan berdasarkan V5 menafsirkan[^.]*Token[^.]*API/u,
    vi: /giải thích dựa trên V5 diễn giải[^.]*Token[^.]*API/u,
};
for (const [locale, qualifier] of Object.entries(interpretation)) {
  test(`${locale} 07 scope qualifies the API meaning as a V5-based interpretation`, async () => {
    const dictionary = JSON.parse(await readFile(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'));
    const localized = translateData(beginnerLearningSummaries['07'], locale, dictionary) as BeginnerLearningSummaryCopy;
    assert.match((localized.detailNotes || []).join(' '), qualifier, locale);
  });
}

test('08 separates measurable targets and merger plans from results and separately checked share rights', () => {
  const summary = beginnerLearningSummaries['08'];
  assert.ok(summary, '08 needs its plain opening');
  assert.match(summary.answer, /FBAC[^.]*합병[^.]*상장[^.]*계획/u);
  assert.match(summary.example || '', /500만[^.]*목표[^.]*현재[^.]*뜻은 아닙니다/u);
  assert.match(summary.scope, /2026~2028[^.]*FBAC·SPAC/u);
  assert.match(summary.scope, /현재 출시[^.]*이용자[^.]*매출[^.]*승인 상태[^.]*확인/u);
  assert.match(summary.scope, /주식 소유권[^.]*지급 조건[^.]*대상 법인[^.]*공식 계약[^.]*따로 확인/u);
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
      for (const field of ['title', 'answer', 'scope'] as const) assert.ok(localized[field]?.trim(), `${locale}/${id}/${field}`);
      if (id === '07') assert.ok(localized.detailNotes?.every(note => note.trim()), `${locale}/${id}: source qualifications remain`);
      else assert.ok(localized.example?.trim(), `${locale}/${id}: target comparison remains`);
      if (id === '07') {
        assert.match(localized.answer, /OneAI/u, locale);
        assert.match(localized.answer, /GPU/u, locale);
        assert.match((localized.detailNotes || []).join(' '), /V5.*Token.*API/u, locale);
        assert.match((localized.detailNotes || []).join(' '), /2026/u, locale);
      } else {
        assert.match(localized.answer, /FBAC/u, locale);
        assert.match(localized.scope, /2026.*2028.*FBAC.*SPAC/u, locale);
      }
    }
  }
});
