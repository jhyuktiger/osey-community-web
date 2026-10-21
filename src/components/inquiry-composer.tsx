'use client';

import { Suspense, useEffect, useRef, useState, type MouseEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { Check, Clipboard, ChevronDown, X } from 'lucide-react';
import { createInquiryMailto } from '@/lib/inquiry-email';
import { externalHistoryData } from '@/lib/history-state';
import { composeInquiryBody, inquiryContextFromSearch, type InquiryContext } from '@/lib/inquiry-context';
import { InquiryNavigationGuard } from '@/i18n/inquiry-navigation-guard';
import { useCopyFeedback } from './use-copy-feedback';
import styles from './inquiry-composer.module.css';
import './action-feedback.css';

const preparation = ['문의한 페이지나 서비스를 확인했어요.', '안내 자료의 날짜와 내 이용 시점을 대조했어요.', '발생 단계와 현재 표시된 상태를 정리했어요.', '개인키·복구 문구·인증번호를 제외했어요.'];
const defaultSubject = (topic: string) => `[OSEY 문의] ${topic}`;

// Keep query-dependent work inside this tiny boundary so static form HTML remains available.
function InquiryContextObserver({ onLocation }: { onLocation: () => void }) {
  const params = useSearchParams();
  const apply = useRef(onLocation);
  apply.current = onLocation;
  useEffect(() => { apply.current(); }, [params]);
  useEffect(() => {
    const update = () => apply.current();
    window.addEventListener('popstate', update);
    window.addEventListener('hashchange', update);
    window.addEventListener('pageshow', update);
    return () => {
      window.removeEventListener('popstate', update);
      window.removeEventListener('hashchange', update);
      window.removeEventListener('pageshow', update);
    };
  }, []);
  return null;
}

export function InquiryComposer({ email, topics }: { email: string; topics: string[] }) {
  const initialTopic = topics[0] ?? '프로젝트';
  const [ready, setReady] = useState(false);
  const [topic, setTopic] = useState(initialTopic);
  const [subject, setSubject] = useState(defaultSubject(initialTopic));
  const [body, setBody] = useState('');
  const [situation, setSituation] = useState('');
  const [context, setContext] = useState<InquiryContext | null>(null);
  const lastContextSearch = useRef<string | null>(null);
  const dirtyRef = useRef(false);
  const contextFocusPending = useRef(false);
  const topicInput = useRef<HTMLSelectElement>(null);
  const [checked, setChecked] = useState<number[]>([]);
  const [errors, setErrors] = useState({ subject: false, body: false });
  const subjectDetails = useRef<HTMLDetailsElement>(null);
  const subjectInput = useRef<HTMLInputElement>(null);
  const bodyInput = useRef<HTMLTextAreaElement>(null);
  const { status: copyStatus, pending: copyPending, copy, reset: resetCopy } = useCopyFeedback();
  useEffect(() => { setReady(true); }, []);

  function changeTopic(next: string) {
    setSubject(current => current === defaultSubject(topic) ? defaultSubject(next) : current);
    setTopic(next);
    resetCopy();
  }
  function validateDraft() {
    if (!ready) return false;
    const invalid = { subject: !subject.trim(), body: !body.trim() };
    setErrors(invalid);
    if (invalid.subject) {
      if (subjectDetails.current) subjectDetails.current.open = true;
      subjectInput.current?.focus();
    }
    else if (invalid.body) bodyInput.current?.focus();
    return !invalid.subject && !invalid.body;
  }
  function openEmail(event: MouseEvent<HTMLAnchorElement>) {
    if (!validateDraft()) event.preventDefault();
  }
  const messageBody = composeInquiryBody(body, situation, context);
  const mailto = ready ? createInquiryMailto(email, subject, messageBody) : undefined;
  const dirty = ready && (subject !== defaultSubject(topic) || body.length > 0 || situation.length > 0);
  dirtyRef.current = dirty;
  function updateContext() {
    const search = window.location.search;
    if (lastContextSearch.current === search || dirtyRef.current) return;
    lastContextSearch.current = search;
    const next = inquiryContextFromSearch(search);
    contextFocusPending.current = Boolean(next && next.id !== context?.id && window.location.hash === '#inquiry');
    setContext(next);
    if (next && topics.includes(next.topic)) {
      setSubject(current => current === defaultSubject(topic) ? defaultSubject(next.topic) : current);
      setTopic(next.topic);
    }
    resetCopy();
  }
  useEffect(() => {
    if (!context || !contextFocusPending.current) return;
    contextFocusPending.current = false;
    const frame = requestAnimationFrame(() => {
      const active = document.activeElement;
      // A reader who has already started interacting with the form keeps focus.
      if (dirtyRef.current || window.location.hash !== '#inquiry' || active instanceof HTMLElement && active.closest('#inquiry') && active.matches('input, textarea, select, [contenteditable="true"]')) return;
      document.getElementById('inquiry-title')?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [context]);
  function removeContext() {
    setContext(null);
    resetCopy();
    const url = new URL(window.location.href);
    url.searchParams.delete('inquiry');
    lastContextSearch.current = url.search;
    window.history.replaceState(externalHistoryData(window.history.state), '', `${url.pathname}${url.search}${url.hash}`);
    topicInput.current?.focus({ preventScroll: true });
  }
  const copyMessage = copyPending ? '문의 준비 문구를 복사하고 있어요.' : copyStatus === 'success' ? '문의 준비 문구를 복사했어요.' : copyStatus === 'error' ? '자동 복사를 사용할 수 없어요. 제목과 작성 내용을 선택해 직접 복사하세요.' : '작성한 내용은 이 페이지에서 서버로 전송하거나 저장하지 않습니다.';

  return <section className={`inquiry-section section ${styles.composer}`} id="inquiry" tabIndex={-1} aria-labelledby="inquiry-title">
    <Suspense fallback={null}><InquiryContextObserver onLocation={updateContext} /></Suspense>
    <InquiryNavigationGuard dirty={dirty} locale="ko" onDiscard={() => { dirtyRef.current = false; lastContextSearch.current = null; setSubject(defaultSubject(topic)); if (subjectDetails.current) subjectDetails.current.open = false; setBody(''); setSituation(''); setErrors({ subject: false, body: false }); resetCopy(); }} />
    <div className={styles.intro}>
      <p className="eyebrow">BEFORE CONTACT</p>
      <h2 id="inquiry-title" className={styles.title} tabIndex={-1}>문의 전에 함께 정리해요</h2>
      <p className="lead">안내·콘텐츠에 관한 궁금한 점을 적어주세요.</p>
      <ol className={styles.steps} aria-label="이메일 문의 절차">
        <li><span aria-hidden="true">01</span>작성하기</li>
        <li><span aria-hidden="true">02</span>이메일 확인</li>
        <li><span aria-hidden="true">03</span>전송하기</li>
      </ol>
    </div>
    <div className={`inquiry-template ${styles.card}`}>
      <fieldset className={styles.fields} disabled={!ready}>
        <legend className={styles.legend}>이메일 문의 작성</legend>
        <label htmlFor="inquiry-topic">문의 주제</label>
        <select ref={topicInput} id="inquiry-topic" value={topic} onChange={event => changeTopic(event.target.value)}>{topics.map(value => <option key={value}>{value}</option>)}</select>
        <details ref={subjectDetails} className={styles.subject} id="inquiry-subject-details">
          <summary>
            <span className={styles.legend}>이메일 제목</span>
            <span className={styles.subjectPreview} data-inquiry-subject-preview>{subject}</span>
            <span className={styles.subjectEdit}>제목 수정</span>
          </summary>
          <label htmlFor="inquiry-subject">이메일 제목</label>
          <input ref={subjectInput} id="inquiry-subject" type="text" maxLength={120} value={subject} autoComplete="off" aria-invalid={errors.subject || undefined} aria-describedby={errors.subject ? 'inquiry-subject-error' : undefined} onChange={event => { setSubject(event.target.value); setErrors(current => ({ ...current, subject: false })); resetCopy(); }} />
          {errors.subject && <p className={styles.error} id="inquiry-subject-error">이메일 제목을 입력하세요.</p>}
        </details>
        {context && <div className={styles.reference} data-inquiry-context>
          <details key={context.id} className={styles.referenceDetails} data-inquiry-context-details>
            <summary><span><span className={styles.referenceLabel}>{context.videoUrl ? '함께 전달할 영상' : context.selection ? '함께 전달할 선택 조건' : '함께 전달할 참고 자료'}</span><span className={styles.referenceTitle}>{context.title}</span></span><ChevronDown size={16} aria-hidden="true" /></summary>
            <div className={styles.referenceContent}><a href={context.sourceHref}>{context.title}</a><p className={styles.referenceHint}>{context.videoUrl ? '영상 제목·회차, 학습 페이지 주소와 YouTube 주소가 이메일·복사 문구에 포함됩니다.' : context.selection ? '선택한 조건과 안내 페이지 주소가 이메일·복사 문구에 포함됩니다.' : '이 자료의 제목과 경로가 이메일·복사 문구에 포함됩니다.'}</p></div>
          </details>
          <button type="button" aria-label="참고 자료 제외" title="참고 자료 제외" data-inquiry-context-remove onClick={removeContext}><X size={18} aria-hidden="true" /></button>
        </div>}
        <label htmlFor="inquiry-template">문의 본문</label>
        <textarea ref={bodyInput} id="inquiry-template" maxLength={4000} value={body} rows={6} placeholder="궁금한 내용을 자유롭게 적어주세요. 예: 노드 참여 전에 어떤 조건을 확인해야 하나요?" aria-invalid={errors.body || undefined} aria-describedby={errors.body ? 'inquiry-body-error' : undefined} onChange={event => { setBody(event.target.value); setErrors(current => ({ ...current, body: false })); resetCopy(); }} />
        {errors.body && <p className={styles.error} id="inquiry-body-error">문의 본문을 입력하세요.</p>}
        <details className={styles.situation} id="inquiry-situation-details">
          <summary>상세 상황 추가 <span className={styles.optional}>(선택)</span></summary>
          <label htmlFor="inquiry-situation">함께 전달할 상황</label>
          <p className={styles.situationHint} id="inquiry-situation-hint">필요할 때 이용한 서비스·발생 단계·시각·화면 문구 등을 적어주세요.</p>
          <textarea id="inquiry-situation" maxLength={2000} value={situation} rows={4} aria-describedby="inquiry-situation-hint" onChange={event => { setSituation(event.target.value); resetCopy(); }} />
        </details>
        <p className={styles.privacy}>개인키·복구 문구·비밀번호·인증번호는 적지 마세요.</p>
        <p className={styles.recipient}>받는 사람 <span data-inquiry-recipient>{email}</span><br />이 사이트의 안내·콘텐츠 문의 창구입니다.</p>
        <div className={styles.actions}>
          <a className="button" href={mailto} aria-describedby="inquiry-send-guidance" aria-disabled={!ready || undefined} tabIndex={ready ? undefined : -1} onClick={openEmail}>작성한 내용으로 이메일 열기</a>
          <p className={styles.sendGuidance} id="inquiry-send-guidance">이메일 앱에서 확인 후 직접 전송하세요. 자동 발송되지 않습니다.</p>
          <button className="button secondary copy-feedback-button" type="button" data-copy-status={copyStatus} disabled={!ready || copyPending} aria-busy={copyPending} onClick={() => { if (validateDraft()) void copy(`제목: ${subject}\n\n${messageBody}`); }}><span className="copy-feedback-icon">{copyStatus === 'success' ? <Check size={18} aria-hidden="true" /> : <Clipboard size={18} aria-hidden="true" />}</span>{copyPending ? '복사 중…' : copyStatus === 'success' ? '문의 문구 복사 완료' : '문의 문구 복사'}</button>
        </div>
      </fieldset>
      <p className="inquiry-copy-status" role="status" aria-live="polite" aria-atomic="true">{copyMessage}</p>
      <p className={styles.guidance}>이메일 앱이 열리지 않거나 긴 본문이 빠지면 ‘문의 문구 복사’ 후 이메일 앱에 붙여넣으세요.</p>
      <noscript><p className={styles.guidance}>JavaScript가 꺼져 있어 문의 내용을 이 페이지에서 작성할 수 없고, 이메일 앱에도 자동으로 채워지지 않아요. <a href={`mailto:${email}`}>운영 이메일 열기</a>로 이동해 제목과 본문을 직접 작성하고 전송하세요.</p></noscript>
    </div>
    <details className={styles.preparation}>
      <summary>준비 체크 <span className={styles.optional}>(선택)</span><span className={`inquiry-status ${styles.count}`} role="status">{checked.length} / {preparation.length} 항목 확인</span></summary>
      <div className="inquiry-checklist">{preparation.map((item, index) => <label key={item}><input type="checkbox" disabled={!ready} checked={checked.includes(index)} onChange={() => setChecked(current => current.includes(index) ? current.filter(value => value !== index) : [...current, index])} /><span>{item}</span></label>)}</div>
    </details>
  </section>;
}
