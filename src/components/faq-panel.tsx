'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Clipboard, Search, X } from 'lucide-react';
import { faqs } from '@/data/content';
import { matchesQuery } from '@/lib/search';
import { GuideLink, PendingAction } from '@/components/ui';
import { useCopyFeedback } from './use-copy-feedback';
import './action-feedback.css';

const categories = ['전체', ...new Set(faqs.map(faq => faq.group))];
const preparation = ['어떤 서비스에서 생긴 일인지 확인했어요.', '안내 자료의 날짜와 내 이용 시점을 대조했어요.', '발생 단계와 현재 표시된 상태를 정리했어요.', '개인키·복구 문구·인증번호를 제외했어요.'];

export function FaqPanel() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('전체');
  const [topic, setTopic] = useState('가입·구독');
  const [checked, setChecked] = useState<number[]>([]);
  const { status: copyStatus, pending: copyPending, copy: copyText, reset: resetCopy } = useCopyFeedback();
  const [focusedFaq, setFocusedFaq] = useState<string | null>(null);
  const search = useRef<HTMLInputElement>(null);

  function clearSearch() {
    search.current?.focus({ preventScroll: true });
    setQuery('');
  }

  useEffect(() => {
    const focus = (event?: Event) => {
      const id: unknown = event instanceof CustomEvent ? event.detail : window.location.hash.slice(1);
      if (typeof id !== 'string' || !/^faq-[1-9]\d*$/.test(id) || Number(id.slice(4)) > faqs.length) return;
      setQuery('');
      setCategory('전체');
      setFocusedFaq(id);
    };
    focus();
    window.addEventListener('hashchange', focus);
    window.addEventListener('popstate', focus);
    window.addEventListener('odyssey:focus-faq', focus);
    return () => {
      window.removeEventListener('hashchange', focus);
      window.removeEventListener('popstate', focus);
      window.removeEventListener('odyssey:focus-faq', focus);
    };
  }, []);
  useEffect(() => {
    if (!focusedFaq) return;
    const item = document.getElementById(focusedFaq) as HTMLDetailsElement | null;
    if (item) {
      item.open = true;
      item.querySelector('summary')?.focus({ preventScroll: true });
      item.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    setFocusedFaq(null);
  }, [focusedFaq]);
  const results = useMemo(() => faqs.filter(faq => (category === '전체' || faq.group === category) && matchesQuery(`${faq.q} ${faq.a} ${faq.group}`, query)), [query, category]);
  const template = `문의 주제: ${topic}\n이용한 서비스: [서비스 이름]\n발생 단계: [가입 / 구매 / 예치 / 내역 확인 등]\n발생 시각: [날짜와 시각]\n현재 표시된 상태: [화면 문구]\n확인한 안내 자료: [제목과 작성일]\n궁금한 점: [확인할 내용을 간단히 정리]\n\n개인키, 복구 문구, 비밀번호, 인증번호는 포함하지 않습니다.`;

  const copyMessage = copyPending ? '문의 준비 문구를 복사하고 있어요.' : copyStatus === 'success' ? '문의 준비 문구를 복사했어요. 확인된 상담 창에서 직접 완성하세요.' : copyStatus === 'error' ? '자동 복사를 사용할 수 없어요. 아래 문구를 선택해 직접 복사하세요.' : '문구만 이 기기에서 복사합니다. 입력 정보나 문의 내용을 전송하지 않습니다.';
  function copyTemplate() { return copyText(template); }

  return <>
    <section className="faq-section section faq-feedback" id="faq" aria-labelledby="faq-title"><div className="faq-heading"><div><p className="eyebrow">QUICK ANSWERS</p><h2 id="faq-title">자주 묻는 질문</h2></div><p>설명은 짧게, 확인할 자료는 가까이.</p></div><div className="faq-search"><label htmlFor="faq-search">질문 검색</label><div className="library-search-field"><Search size={20} aria-hidden="true" /><input ref={search} id="faq-search" type="search" maxLength={160} value={query} onChange={event => setQuery(event.target.value)} placeholder="구독, 노드, 출금…" autoComplete="off" />{query && <button type="button" aria-label="질문 검색어 지우기" onClick={clearSearch}><X size={18} aria-hidden="true" /></button>}</div></div><div className="faq-categories" role="group" aria-label="FAQ 카테고리">{categories.map(group => <button type="button" key={group} aria-pressed={category === group} onClick={() => setCategory(group)}>{group}</button>)}</div><p className="faq-count" role="status" aria-live="polite">{results.length}개 질문</p><div className="faq-results">{results.map(faq => <details className="faq-item" id={`faq-${faqs.indexOf(faq) + 1}`} key={faq.q}><summary><span><small>{faq.group}</small>{faq.q}</span><ChevronDown size={19} aria-hidden="true" /></summary><div className="faq-answer"><p>{faq.a}</p><GuideLink id={faq.related} label="관련 가이드에서 자세히 읽기" /></div></details>)}</div>{results.length === 0 && <div className="library-empty"><h3>일치하는 질문이 없어요.</h3><p>짧은 단어로 다시 검색하거나 전체 카테고리로 넓혀보세요.</p><button type="button" className="button secondary" onClick={() => { clearSearch(); setCategory('전체'); }}>전체 질문 보기</button></div>}</section>
    <section className="inquiry-section section" id="inquiry" aria-labelledby="inquiry-title"><div><p className="eyebrow">BEFORE CONTACT</p><h2 id="inquiry-title">문의 전에 함께 정리해요</h2><p className="lead">확인할 내용을 정리하면 상담에서 필요한 안내를 빠르게 찾을 수 있습니다.</p><div className="inquiry-checklist"><h3>준비 체크</h3>{preparation.map((item, index) => <label key={item}><input type="checkbox" checked={checked.includes(index)} onChange={() => setChecked(current => current.includes(index) ? current.filter(value => value !== index) : [...current, index])} /><span>{item}</span></label>)}</div><p className="inquiry-status" role="status">{checked.length} / {preparation.length} 항목 확인</p><PendingAction label="상담 연결 준비 중" description="상담·단톡방 주소는 운영 측 확인 후 연결됩니다. 이 화면에는 문의를 접수하는 기능이 없습니다." /></div><div className="inquiry-template"><label htmlFor="inquiry-topic">문의 주제</label><select id="inquiry-topic" value={topic} onChange={event => { setTopic(event.target.value); resetCopy(); }}>{categories.filter(group => group !== '전체').map(group => <option key={group}>{group}</option>)}</select><label htmlFor="inquiry-template">복사할 준비 문구</label><textarea id="inquiry-template" readOnly value={template} rows={12} /><button className="button secondary copy-feedback-button" type="button" data-copy-status={copyStatus} disabled={copyPending} aria-busy={copyPending} onClick={copyTemplate}><span className="copy-feedback-icon">{copyStatus === 'success' ? <Check size={18} aria-hidden="true" /> : <Clipboard size={18} aria-hidden="true" />}</span>{copyPending ? '복사 중…' : copyStatus === 'success' ? '문의 문구 복사 완료' : '문의 문구 복사'}</button><p className="inquiry-copy-status" role="status" aria-live="polite" aria-atomic="true">{copyMessage}</p></div></section>
  </>;
}
