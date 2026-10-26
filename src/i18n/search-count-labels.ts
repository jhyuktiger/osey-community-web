import type { SiteLocale } from './locales';

export function viewResultsLabel(locale: SiteLocale, count: number): string {
  switch (locale) {
    case 'ko': return `결과 ${count}개 보기`;
    case 'en': return `View ${count} ${count === 1 ? 'result' : 'results'}`;
    case 'zh-CN': return `查看${count}项结果`;
    case 'ja': return `${count}件の結果を見る`;
    case 'es': return `Ver ${count} ${count === 1 ? 'resultado' : 'resultados'}`;
    case 'id': return `Lihat ${count} hasil`;
    case 'vi': return `Xem ${count} kết quả`;
  }
}

export function resultCountLabel(locale: SiteLocale, count: number, top = false): string {
  switch (locale) {
    case 'ko': return top ? `관련도 높은 상위 ${count}개 결과` : `${count}개 결과`;
    case 'en': return top ? `Top ${count} ${count === 1 ? 'result' : 'results'} by relevance` : `${count} ${count === 1 ? 'result' : 'results'}`;
    case 'zh-CN': return top ? `相关性最高的${count}项结果` : `${count}项结果`;
    case 'ja': return top ? `関連度の高い上位${count}件の結果` : `${count}件の結果`;
    case 'es': return top ? count === 1 ? 'El resultado más relevante' : `Los ${count} resultados más relevantes` : `${count} ${count === 1 ? 'resultado' : 'resultados'}`;
    case 'id': return top ? `${count} hasil paling relevan` : `${count} hasil`;
    case 'vi': return top ? `${count} kết quả phù hợp nhất` : `${count} kết quả`;
  }
}

export function faqCountLabel(locale: SiteLocale, count: number): string {
  switch (locale) {
    case 'ko': return `${count}개 질문`;
    case 'en': return `${count} ${count === 1 ? 'question' : 'questions'}`;
    case 'zh-CN': return `${count}个问题`;
    case 'ja': return `${count}件の質問`;
    case 'es': return `${count} ${count === 1 ? 'pregunta' : 'preguntas'}`;
    case 'id': return `${count} pertanyaan`;
    case 'vi': return `${count} câu hỏi`;
  }
}

// Presentation ranges belong to the complete localized phrase, rather than to
// independently translated UI fragments. They keep the result bold and total muted.
export function guideCountSummaryParts(locale: SiteLocale, count: number, total: number) {
  switch (locale) {
    case 'ko': return { before: '가이드 ', count: String(count), after: '개 ', total: `/ 전체 ${total}개` };
    case 'en': return { before: 'Guides ', count: String(count), after: ' ', total: `of ${total}` };
    case 'zh-CN': return { before: '指南', count: String(count), after: '篇 ', total: `/ 共${total}篇` };
    case 'ja': return { before: 'ガイド', count: String(count), after: '件 ', total: `/ 全${total}件` };
    case 'es': return { before: 'Guías: ', count: String(count), after: ' ', total: `de ${total}` };
    case 'id': return { before: 'Panduan: ', count: String(count), after: ' ', total: `dari ${total}` };
    case 'vi': return { before: 'Bài hướng dẫn: ', count: String(count), after: ' ', total: `/ ${total}` };
  }
}

export function guideCountSummary(locale: SiteLocale, count: number, total: number): string {
  const parts = guideCountSummaryParts(locale, count, total);
  return parts.before + parts.count + parts.after + parts.total;
}

export function selectedFilterCountLabel(locale: SiteLocale, count: number): string {
  switch (locale) {
    case 'ko': return `필터, ${count}개 선택됨`;
    case 'en': return `Filters, ${count} ${count === 1 ? 'filter' : 'filters'} selected`;
    case 'zh-CN': return `筛选，已选择${count}项`;
    case 'ja': return `フィルター、${count}件選択中`;
    case 'es': return `Filtros, ${count} ${count === 1 ? 'filtro seleccionado' : 'filtros seleccionados'}`;
    case 'id': return `Filter, ${count} dipilih`;
    case 'vi': return `Bộ lọc, đã chọn ${count}`;
  }
}

export function guideRecoveryCountLabel(locale: SiteLocale, count: number): string {
  switch (locale) {
    case 'ko': return `가이드 ${count}개`;
    case 'en': return `${count} ${count === 1 ? 'guide' : 'guides'}`;
    case 'zh-CN': return `${count}篇指南`;
    case 'ja': return `ガイド${count}件`;
    case 'es': return `${count} ${count === 1 ? 'guía' : 'guías'}`;
    case 'id': return `${count} panduan`;
    case 'vi': return `${count} bài hướng dẫn`;
  }
}

export function guideFilterNote(locale: SiteLocale, total: number): string {
  switch (locale) {
    case 'ko': return `같은 기준자료로 정리한 ${total}개 안내입니다. 단계와 주제를 함께 선택하세요.`;
    case 'en': return `${total} ${total === 1 ? 'guide uses' : 'guides use'} the same reference materials. Select a stage and topic together.`;
    case 'zh-CN': return `这${total}篇指南基于相同参考资料整理。请同时选择阶段和主题。`;
    case 'ja': return `同じ参考資料に基づく${total}件のガイドです。段階とテーマを組み合わせて選択してください。`;
    case 'es': return `Hay ${total} ${total === 1 ? 'guía basada' : 'guías basadas'} en las mismas fuentes. Selecciona una etapa y un tema.`;
    case 'id': return `${total} panduan ini disusun dari sumber referensi yang sama. Pilih tahap dan topik bersamaan.`;
    case 'vi': return `${total} bài hướng dẫn được biên soạn từ cùng nguồn tham khảo. Hãy chọn cả giai đoạn và chủ đề.`;
  }
}
