import test from 'node:test';
import assert from 'node:assert/strict';
import type { SiteLocale } from '../src/i18n/locales.ts';

// These literal fixtures catch incorrect word order, missing spaces and singular agreement.
const fixtures: Record<SiteLocale, {
  view: string[]; results: string[]; top: string[]; faq: string[];
  guides: string[]; selected: string[]; recovery: string[]; note: string[];
}> = {
  ko: {
    view: ['결과 0개 보기', '결과 1개 보기', '결과 4개 보기'],
    results: ['0개 결과', '1개 결과', '4개 결과'],
    top: ['관련도 높은 상위 0개 결과', '관련도 높은 상위 1개 결과', '관련도 높은 상위 4개 결과'],
    faq: ['0개 질문', '1개 질문', '4개 질문'],
    guides: ['가이드 0개 / 전체 19개', '가이드 1개 / 전체 19개', '가이드 4개 / 전체 19개'],
    selected: ['필터, 0개 선택됨', '필터, 1개 선택됨', '필터, 4개 선택됨'],
    recovery: ['가이드 0개', '가이드 1개', '가이드 4개'],
    note: ['같은 기준자료로 정리한 0개 안내입니다. 단계와 주제를 함께 선택하세요.', '같은 기준자료로 정리한 1개 안내입니다. 단계와 주제를 함께 선택하세요.', '같은 기준자료로 정리한 4개 안내입니다. 단계와 주제를 함께 선택하세요.'],
  },
  en: {
    view: ['View 0 results', 'View 1 result', 'View 4 results'],
    results: ['0 results', '1 result', '4 results'],
    top: ['Top 0 results by relevance', 'Top 1 result by relevance', 'Top 4 results by relevance'],
    faq: ['0 questions', '1 question', '4 questions'],
    guides: ['Guides 0 of 19', 'Guides 1 of 19', 'Guides 4 of 19'],
    selected: ['Filters, 0 filters selected', 'Filters, 1 filter selected', 'Filters, 4 filters selected'],
    recovery: ['0 guides', '1 guide', '4 guides'],
    note: ['0 guides use the same reference materials. Select a stage and topic together.', '1 guide uses the same reference materials. Select a stage and topic together.', '4 guides use the same reference materials. Select a stage and topic together.'],
  },
  'zh-CN': {
    view: ['查看0项结果', '查看1项结果', '查看4项结果'],
    results: ['0项结果', '1项结果', '4项结果'],
    top: ['相关性最高的0项结果', '相关性最高的1项结果', '相关性最高的4项结果'],
    faq: ['0个问题', '1个问题', '4个问题'],
    guides: ['指南0篇 / 共19篇', '指南1篇 / 共19篇', '指南4篇 / 共19篇'],
    selected: ['筛选，已选择0项', '筛选，已选择1项', '筛选，已选择4项'],
    recovery: ['0篇指南', '1篇指南', '4篇指南'],
    note: ['这0篇指南基于相同参考资料整理。请同时选择阶段和主题。', '这1篇指南基于相同参考资料整理。请同时选择阶段和主题。', '这4篇指南基于相同参考资料整理。请同时选择阶段和主题。'],
  },
  ja: {
    view: ['0件の結果を見る', '1件の結果を見る', '4件の結果を見る'],
    results: ['0件の結果', '1件の結果', '4件の結果'],
    top: ['関連度の高い上位0件の結果', '関連度の高い上位1件の結果', '関連度の高い上位4件の結果'],
    faq: ['0件の質問', '1件の質問', '4件の質問'],
    guides: ['ガイド0件 / 全19件', 'ガイド1件 / 全19件', 'ガイド4件 / 全19件'],
    selected: ['フィルター、0件選択中', 'フィルター、1件選択中', 'フィルター、4件選択中'],
    recovery: ['ガイド0件', 'ガイド1件', 'ガイド4件'],
    note: ['同じ参考資料に基づく0件のガイドです。段階とテーマを組み合わせて選択してください。', '同じ参考資料に基づく1件のガイドです。段階とテーマを組み合わせて選択してください。', '同じ参考資料に基づく4件のガイドです。段階とテーマを組み合わせて選択してください。'],
  },
  es: {
    view: ['Ver 0 resultados', 'Ver 1 resultado', 'Ver 4 resultados'],
    results: ['0 resultados', '1 resultado', '4 resultados'],
    top: ['Los 0 resultados más relevantes', 'El resultado más relevante', 'Los 4 resultados más relevantes'],
    faq: ['0 preguntas', '1 pregunta', '4 preguntas'],
    guides: ['Guías: 0 de 19', 'Guías: 1 de 19', 'Guías: 4 de 19'],
    selected: ['Filtros, 0 filtros seleccionados', 'Filtros, 1 filtro seleccionado', 'Filtros, 4 filtros seleccionados'],
    recovery: ['0 guías', '1 guía', '4 guías'],
    note: ['Hay 0 guías basadas en las mismas fuentes. Selecciona una etapa y un tema.', 'Hay 1 guía basada en las mismas fuentes. Selecciona una etapa y un tema.', 'Hay 4 guías basadas en las mismas fuentes. Selecciona una etapa y un tema.'],
  },
  id: {
    view: ['Lihat 0 hasil', 'Lihat 1 hasil', 'Lihat 4 hasil'],
    results: ['0 hasil', '1 hasil', '4 hasil'],
    top: ['0 hasil paling relevan', '1 hasil paling relevan', '4 hasil paling relevan'],
    faq: ['0 pertanyaan', '1 pertanyaan', '4 pertanyaan'],
    guides: ['Panduan: 0 dari 19', 'Panduan: 1 dari 19', 'Panduan: 4 dari 19'],
    selected: ['Filter, 0 dipilih', 'Filter, 1 dipilih', 'Filter, 4 dipilih'],
    recovery: ['0 panduan', '1 panduan', '4 panduan'],
    note: ['0 panduan ini disusun dari sumber referensi yang sama. Pilih tahap dan topik bersamaan.', '1 panduan ini disusun dari sumber referensi yang sama. Pilih tahap dan topik bersamaan.', '4 panduan ini disusun dari sumber referensi yang sama. Pilih tahap dan topik bersamaan.'],
  },
  vi: {
    view: ['Xem 0 kết quả', 'Xem 1 kết quả', 'Xem 4 kết quả'],
    results: ['0 kết quả', '1 kết quả', '4 kết quả'],
    top: ['0 kết quả phù hợp nhất', '1 kết quả phù hợp nhất', '4 kết quả phù hợp nhất'],
    faq: ['0 câu hỏi', '1 câu hỏi', '4 câu hỏi'],
    guides: ['Bài hướng dẫn: 0 / 19', 'Bài hướng dẫn: 1 / 19', 'Bài hướng dẫn: 4 / 19'],
    selected: ['Bộ lọc, đã chọn 0', 'Bộ lọc, đã chọn 1', 'Bộ lọc, đã chọn 4'],
    recovery: ['0 bài hướng dẫn', '1 bài hướng dẫn', '4 bài hướng dẫn'],
    note: ['0 bài hướng dẫn được biên soạn từ cùng nguồn tham khảo. Hãy chọn cả giai đoạn và chủ đề.', '1 bài hướng dẫn được biên soạn từ cùng nguồn tham khảo. Hãy chọn cả giai đoạn và chủ đề.', '4 bài hướng dẫn được biên soạn từ cùng nguồn tham khảo. Hãy chọn cả giai đoạn và chủ đề.'],
  },
};

for (const locale of Object.keys(fixtures) as SiteLocale[]) {
  test(`${locale} count phrases preserve complete grammar for zero, one and many`, async () => {
    const labels = await import('../src/i18n/search-count-labels.ts');
    for (const [index, count] of [0, 1, 4].entries()) {
      const expected = fixtures[locale];
      assert.equal(labels.viewResultsLabel(locale, count), expected.view[index]);
      assert.equal(labels.resultCountLabel(locale, count), expected.results[index]);
      assert.equal(labels.resultCountLabel(locale, count, true), expected.top[index]);
      assert.equal(labels.faqCountLabel(locale, count), expected.faq[index]);
      assert.equal(labels.guideCountSummary(locale, count, 19), expected.guides[index]);
      assert.equal(labels.selectedFilterCountLabel(locale, count), expected.selected[index]);
      assert.equal(labels.guideRecoveryCountLabel(locale, count), expected.recovery[index]);
      assert.equal(labels.guideFilterNote(locale, count), expected.note[index]);
    }
  });
}

test('guide summary keeps the current result count separate from the real total', async () => {
  const { guideCountSummary } = await import('../src/i18n/search-count-labels.ts');
  assert.equal(guideCountSummary('en', 0, 0), 'Guides 0 of 0');
  assert.equal(guideCountSummary('en', 1, 1), 'Guides 1 of 1');
  assert.equal(guideCountSummary('ko', 4, 4), '가이드 4개 / 전체 4개');
});
