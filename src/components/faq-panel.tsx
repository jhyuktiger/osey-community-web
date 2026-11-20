'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from '@/i18n/document-link';
import { ChevronDown, Search, X } from 'lucide-react';
import { participation } from '@/data/content';
import { faqs, faqGroupOrder, resolveFaq, type SiteFaq } from '@/data/faq-catalog';
import { matchesQuery } from '@/lib/search';
import { prioritizeFaqSearchResults } from '@/lib/faq-search-order';
import { inquiryContextHref } from '@/lib/inquiry-context';
import { faqBrowseAll, faqSearchHandoff, faqSearchQuery } from '@/lib/faq-search-query';
import { takeFaqBrowseAll } from '@/i18n/faq-browse-intent';
import { takeFaqLanguageHandoff } from '@/i18n/faq-language-handoff';
import type { SiteLocale } from '@/i18n/locales';
import { FAQ_BROWSE_STATE_KEY, parseFaqBrowseState, type FaqBrowseState } from '@/lib/faq-browse-state';
import { GuideLink } from '@/components/ui';
import { InquiryComposer } from './inquiry-composer';
import { SearchReturnLink } from './search-return-link';
import { FaqCount } from '@/i18n/search-count-components';
import { questionSearchTopic, searchTopicIds, withLegacySearchKeywords } from '@/i18n/search-intents';
import { FaqPolicyLine } from '@/i18n/faq-policy-line';
import { nodeBenefitPolicy } from '@/data/node-policy';
import { BotComputingScheduleNotice } from './bot-computing-schedule-notice';
import { PrivatePdfNote } from './private-pdf-note';
import './action-feedback.css';
import './disclosure-motion.css';
import styles from './headquarters-questions.module.css';

const categories = ['전체', ...faqGroupOrder.filter(group => faqs.some(faq => faq.group === group))];

const defaults: FaqBrowseState = { query: '', category: '전체', openIds: [], originId: null, hashId: null, view: 'featured' };

function FaqQueryRestore({ restore }: { restore: () => void }) {
  const query = useSearchParams().toString();
  useEffect(() => { restore(); }, [query, restore]);
  return null;
}

export function FaqPanel() {
  const [browse, setBrowse] = useState<FaqBrowseState>(defaults);
  const [enhanced, setEnhanced] = useState(false);
  const browseRef = useRef(browse);
  const navigationRestore = useRef<() => void>(() => {});
  const restoreNavigation = useCallback(() => navigationRestore.current(), []);
  const initialized = useRef(false);
  const historyEnvelope = useRef<Record<string, unknown> | null>(null);
  const [focusedFaq, setFocusedFaq] = useState<string | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const { query, category, openIds, view = 'featured' } = browse;

  function remember(next: FaqBrowseState) {
    if (!initialized.current || window.location.pathname.replace(/\/$/, '') !== '/support') return;
    try {
      // Keep this entry and Next's router fields intact; omit the URL argument
      // so saving local context does not dispatch a router navigation.
      // Native same-document fragments create a null-state entry. Its router
      // tree is still this mounted support page's last history envelope.
      const envelope = window.history.state ?? historyEnvelope.current;
      window.history.replaceState({ ...envelope, [FAQ_BROWSE_STATE_KEY]: next }, '');
      historyEnvelope.current = window.history.state;
    } catch { /* Browsing remains usable when history writes are restricted. */ }
  }
  function change(patch: Partial<FaqBrowseState>) {
    const next = { ...browseRef.current, ...patch };
    browseRef.current = next;
    setBrowse(next);
    remember(next);
  }
  function clearSearch() {
    search.current?.focus({ preventScroll: true });
    change({ query: '', originId: null });
  }

  useEffect(() => {
    setEnhanced(true);
    const path = window.location.pathname;
    let previousQuery: string | null | undefined;
    let previousBrowseAll: boolean | undefined;
    const focus = (event?: Event) => {
      if (window.location.pathname !== path) return;
      const id: unknown = event instanceof CustomEvent ? event.detail : window.location.hash.slice(1);
      const faq = resolveFaq(id);
      if (typeof id !== 'string' || !faq) return false;
      const handoffQuery = faqSearchQuery(window.location.search);
      const next: FaqBrowseState = { ...defaults, view: 'all', openIds: [faq.id], hashId: id, ...(handoffQuery ? { handoffQuery } : {}) };
      browseRef.current = next;
      setBrowse(next);
      setFocusedFaq(faq.id);
      // Explicit FAQ destinations always clear filters before taking focus.
      initialized.current = true;
      // Global search fires before pushing its destination. Keep the old
      // entry's browsing context available for Back to a different hash.
      if (!(event instanceof CustomEvent) || window.location.hash === `#${id}`) remember(next);
      return true;
    };
    const restore = (event?: Event) => {
      if (window.location.pathname !== path) return;
      const saved = parseFaqBrowseState(window.history.state?.[FAQ_BROWSE_STATE_KEY]);
      const hash = window.location.hash.slice(1);
      const urlQuery = faqSearchQuery(window.location.search);
      const browseAll = faqBrowseAll(window.location.search);
      const explicitAll = browseAll && takeFaqBrowseAll(`${window.location.pathname}${window.location.search}${window.location.hash}`);
      const queryChanged = previousQuery !== undefined && (previousQuery !== urlQuery || previousBrowseAll !== browseAll);
      previousQuery = urlQuery;
      previousBrowseAll = browseAll;
      const languageState = !initialized.current ? parseFaqBrowseState(takeFaqLanguageHandoff(window.location.pathname + window.location.search + window.location.hash, document.documentElement.lang as SiteLocale)) : null;
      if (languageState) {
        browseRef.current = languageState;
        setBrowse(languageState);
        setFocusedFaq(resolveFaq(languageState.originId)?.id || (languageState.hashId && languageState.openIds.some(id => resolveFaq(id)?.id === resolveFaq(languageState.hashId)?.id) ? resolveFaq(languageState.hashId)?.id || null : null));
        initialized.current = true;
        remember(languageState);
        return;
      }
      // An entry can keep its original FAQ hash while the reader changes
      // filters. Only a new target takes precedence over those later edits.
      if ((saved?.hashId !== hash || (!event && queryChanged)) && focus()) return;
      // Next can echo the initial query after hydration or after a local
      // history write. Neither echo should overwrite an editable draft.
      if (initialized.current && !event && !queryChanged && !explicitAll) return;
      const fallback = initialized.current ? { ...browseRef.current, originId: null, hashId: null } : defaults;
      // Fragment-only navigation has no new question. Keep live edits if a
      // native anchor has not yet acquired its own saved browsing context.
      const context = explicitAll ? null : saved || (initialized.current && !queryChanged ? fallback : null);
      const restored = faqSearchHandoff(urlQuery, context, urlQuery || browseAll ? defaults : fallback, browseAll);
      const next: FaqBrowseState = { ...restored, view: restored.view || 'all' };
      browseRef.current = next;
      setBrowse(next);
      setFocusedFaq(resolveFaq(next.originId)?.id || (next.hashId && next.openIds.some(id => resolveFaq(id)?.id === resolveFaq(next.hashId)?.id) ? resolveFaq(next.hashId)?.id || null : null));
      initialized.current = true;
      remember(next);
    };
    navigationRestore.current = restore;
    restore();
    window.addEventListener('hashchange', restore);
    window.addEventListener('popstate', restore);
    window.addEventListener('pageshow', restore);
    window.addEventListener('odyssey:focus-faq', focus);
    window.addEventListener('odyssey:browse-all-faq', restore);
    return () => {
      navigationRestore.current = () => {};
      window.removeEventListener('hashchange', restore);
      window.removeEventListener('popstate', restore);
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('odyssey:focus-faq', focus);
      window.removeEventListener('odyssey:browse-all-faq', restore);
    };
  }, []);
  useEffect(() => {
    if (!focusedFaq) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const item = document.getElementById(focusedFaq) as HTMLDetailsElement | null;
        if (item) {
          item.querySelector('summary')?.focus({ preventScroll: true });
          item.scrollIntoView({ block: 'start', behavior: 'instant' });
        }
        setFocusedFaq(null);
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusedFaq]);
  const results = useMemo(() => {
    const topic = questionSearchTopic(query);
    const intended: readonly string[] = topic ? searchTopicIds[topic] : [];
    const eligible = faqs.filter(faq => {
      const answers = faq.searchScope === 'summary' ? [faq.a] : [faq.a, faq.detail || '', faq.caution || ''];
      const text = withLegacySearchKeywords([faq.q, ...answers, faq.group, ...faq.aliases].join(' '), faq.id);
      return (category === '전체' || faq.group === category) &&
        (query.trim() || category !== '전체' || view === 'all' || faq.featured) &&
        (matchesQuery(text, query) || intended.includes(faq.id) || faq.legacyIds?.some(id => intended.includes(id)));
    });
    return prioritizeFaqSearchResults(eligible, query);
  }, [query, category, view]);

  function renderQuestion(faq: SiteFaq) {
    const isOpen = openIds.some(id => resolveFaq(id)?.id === faq.id);
    const nodePolicy = ['qa-node-benefit-comparison', 'qa-node-benefit-start', 'qa-faq-09-10'].includes(faq.id);
    return <div className={styles.entry} key={faq.id}>
      {(faq.legacyIds || []).map(id => <span key={id} id={id} className={styles.alias} aria-hidden="true" />)}
      <details className={`faq-item ${styles.question}`} data-disclosure-motion id={faq.id} open={isOpen} onToggle={event => {
        const { open } = event.currentTarget;
        const current = browseRef.current.openIds;
        const sameAnswer = current.some(id => resolveFaq(id)?.id === faq.id);
        if (open !== sameAnswer) change({ openIds: open ? [...current, faq.id] : current.filter(id => resolveFaq(id)?.id !== faq.id) });
      }}>
        <summary>
          <span className={styles.summary}>
            <small>{faq.group}{faq.status === 'planned' && <span className={styles.status}>계획·예정</span>}{faq.status === 'check' && <span className={styles.status}>기준 확인 필요</span>}</small>
            <span className={styles.title}>{faq.q}</span>
            {!isOpen && query.trim() && matchesQuery(faq.a, query) && <span className={styles.answer}>{faq.a}</span>}
          </span>
          <ChevronDown size={19} aria-hidden="true" data-disclosure-chevron />
        </summary>
        <div className={`faq-answer ${styles.detail}`} data-disclosure-body>
          <p className={styles.answer}>{faq.a}</p>
          {nodePolicy && <FaqPolicyLine locale="ko" className={styles.caution} />}
          {faq.caution && <p className={styles.caution}>{faq.caution}</p>}
          {faq.detail && faq.detail.split(/\n\s*\n/u).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          {faq.id === 'qa-node-benefit-start' && <BotComputingScheduleNotice locale="ko" id="faq-bot-computing-schedule" compact showPreview={false} />}
          {!!faq.sources.length && <div className={styles.sources}>
            <p>본사 자료 · 2026.10 기준</p>
            <ul>{faq.sources.map(source => <li key={`${source.chapter}-${source.number}-${source.page}`}>
              <span data-source-ref={`hq-${source.chapter}-${source.number}`}>
                본사 문항 <span>{source.chapter}.{source.number}</span> · PDF <span>{source.page}</span>
              </span>
            </li>)}</ul>
            <PrivatePdfNote locale="ko" />
            {nodePolicy && <ul><li><a href={nodeBenefitPolicy.sourceHref} target="_blank" rel="noopener noreferrer">노드 혜택 조정 시행 연기 공지<span className="sr-only"> · 한국어 JPEG 이미지 · 새 탭에서 열림</span></a></li><li><a href={nodeBenefitPolicy.originalNotice.sourceHref} target="_blank" rel="noopener noreferrer">ODYSSEY No.002 · 2026.10.16<span className="sr-only"> · 한국어 원문 · 새 탭에서 열림</span></a></li></ul>}
          </div>}
          <div className={styles.links}>
            {faq.inquiry ? <Link className="text-link" href={inquiryContextHref(faq.id)}>이메일 문의 안내 보기</Link> : <GuideLink id={faq.related} label="관련 가이드에서 자세히 읽기" />}
            <a className="text-link" href={`#${faq.id}`}>이 질문 주소</a>
            {isOpen && <SearchReturnLink locale="ko" className="text-link" expectedHash={`#${faq.id}`} />}
          </div>
        </div>
      </details>
    </div>;
  }

  return <>
    <Suspense fallback={null}><FaqQueryRestore restore={restoreNavigation} /></Suspense>
    <section className="faq-section section faq-feedback" id="faq" tabIndex={-1} aria-labelledby="faq-title" onClickCapture={event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>('a[href]');
      const href = anchor?.getAttribute('href');
      const link = href?.startsWith('/guides/') || href?.startsWith('/support?inquiry=') ? anchor : null;
      const item = link?.closest<HTMLDetailsElement>('.faq-item');
      if (item) change({ originId: item.id });
    }}>
      <div className={`faq-heading ${styles.heading}`}><h2 id="faq-title">자주 묻는 질문</h2></div>
      <p className={styles.intro}>본사 자료 · 2026.10 기준. 설명·예정 사항은 이후 변경 공고와 함께 확인하세요.</p>
      <div className="faq-search"><label htmlFor="faq-search">질문 검색</label><div className="library-search-field"><Search size={20} aria-hidden="true" /><input ref={search} id="faq-search" type="search" maxLength={160} value={query} disabled={!enhanced} onChange={event => change({ query: event.target.value.slice(0, 160), originId: null })} placeholder="100 USDT, 원금, 출금, 구독…" autoComplete="off" />{query && <button type="button" aria-label="질문 검색어 지우기" onClick={clearSearch}><X size={18} aria-hidden="true" /></button>}</div></div>
      <div className={styles.toolbar}><div className={styles.views} role="group" aria-label="질문 보기">
        <button type="button" disabled={!enhanced} aria-pressed={view === 'featured' && !query && category === '전체'} onClick={() => change({ view: 'featured', query: '', category: '전체', originId: null })}>핵심 질문</button>
        <button type="button" disabled={!enhanced} aria-pressed={view === 'all' && !query && category === '전체'} onClick={() => change({ view: 'all', query: '', category: '전체', originId: null })}>전체 질문</button>
      </div>
      <details className={styles.topics} data-faq-topics=""><summary><span>주제</span><strong>{category}</strong><ChevronDown size={18} aria-hidden="true" /></summary><div className="faq-categories" role="group" aria-label="FAQ 카테고리">{categories.map(group => <button type="button" key={group} disabled={!enhanced} aria-pressed={category === group} onClick={() => change({ category: group, originId: null })}>{group}</button>)}</div></details></div>
      <p className="faq-count" role="status" aria-live="polite"><FaqCount locale="ko" count={results.length} /></p>
      <div className="faq-results">{results.map(renderQuestion)}</div>
      {/* A direct fragment can natively open this disclosure before hydration.
          Its browser-owned open attribute is intentional; the fallback retires after enhancement. */}
      {!enhanced && <details className={styles.fallback} data-faq-fallback="" suppressHydrationWarning><summary>전체 질문 읽기</summary><p>검색은 JavaScript를 켜면 사용할 수 있습니다. 아래에서 모든 질문과 답변을 읽을 수 있습니다.</p>{faqs.filter(faq => !faq.featured).map(renderQuestion)}</details>}
      {results.length === 0 && <div className="library-empty"><h3>일치하는 질문이 없어요.</h3><p>짧은 단어로 다시 검색하거나 전체 카테고리로 넓혀보세요.</p><button type="button" className="button secondary" onClick={() => { clearSearch(); change({ category: '전체', view: 'all' }); }}>전체 질문 보기</button></div>}
    </section>
    <InquiryComposer email={participation.supportEmail} topics={categories.filter(group => group !== '전체')} />
  </>;
}
