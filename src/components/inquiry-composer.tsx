'use client';

import { Suspense, useEffect, useRef, useState, type ClipboardEvent, type MouseEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { ChevronDown, X } from 'lucide-react';
import { LucianIcon } from '@/i18n/lucian-icon';
import { createInquiryMailto } from '@/lib/inquiry-email';
import { externalHistoryData } from '@/lib/history-state';
import { composeInquiryBody, inquiryContextFromSearch, isSamePageInquirySearchHandoff, withoutInquiryContext, type InquiryContext } from '@/lib/inquiry-context';
import { InquiryNavigationGuard } from '@/i18n/inquiry-navigation-guard';
import { excludeInquiryReference, forgetInquiryDraft, inquiryDraftMemoryKey, inquiryReferenceExcluded, recallInquiryDraft, rememberInquiryDraft } from '@/i18n/inquiry-draft-memory';
import { InquiryInputFeedback, InquiryRecipient, InquiryScopeGuidance } from '@/i18n/inquiry-input-assistance';
import { INQUIRY_INPUT_LIMITS, inquiryPasteExceedsLimit, type InquiryInputField } from '@/lib/inquiry-input-limits';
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
  const draftMemoryKey = useRef<string | null>(null);
  const latestDraft = useRef({ topic, subject, body, situation });
  latestDraft.current = { topic, subject, body, situation };
  const dirtyRef = useRef(false);
  const contextFocusPending = useRef(false);
  const topicInput = useRef<HTMLSelectElement>(null);
  const [checked, setChecked] = useState<number[]>([]);
  const [errors, setErrors] = useState({ subject: false, body: false });
  const subjectDetails = useRef<HTMLDetailsElement>(null);
  const subjectInput = useRef<HTMLInputElement>(null);
  const bodyInput = useRef<HTMLTextAreaElement>(null);
  const situationInput = useRef<HTMLTextAreaElement>(null);
  const situationDetails = useRef<HTMLDetailsElement>(null);
  const [pasteBlocked, setPasteBlocked] = useState({ subject: false, body: false, situation: false });
  const { status: copyStatus, pending: copyPending, copy, reset: resetCopy } = useCopyFeedback();
  const tooLong = { subject: subject.length > INQUIRY_INPUT_LIMITS.subject, body: body.length > INQUIRY_INPUT_LIMITS.body, situation: situation.length > INQUIRY_INPUT_LIMITS.situation };
  const exceedsLimit = tooLong.subject || tooLong.body || tooLong.situation;
  useEffect(() => { setReady(true); }, []);
  useEffect(() => {
    if (ready) rememberInquiryDraft(draftMemoryKey.current, { topic, subject, body, situation });
  }, [ready, topic, subject, body, situation]);
  useEffect(() => () => { rememberInquiryDraft(draftMemoryKey.current, latestDraft.current); }, []);

  function editDraft() {
    draftMemoryKey.current ??= inquiryDraftMemoryKey(document.documentElement.lang, window.location.search);
  }
  function changeTopic(next: string) {
    editDraft();
    setSubject(current => current === defaultSubject(topic) ? defaultSubject(next) : current);
    setTopic(next);
    clearPasteFeedback('subject');
    resetCopy();
  }
  function validateDraft() {
    if (!ready) return false;
    const invalid = { subject: !subject.trim(), body: !body.trim() };
    setErrors(invalid);
    if (invalid.subject || tooLong.subject) {
      if (subjectDetails.current) subjectDetails.current.open = true;
      subjectInput.current?.focus();
    }
    else if (invalid.body || tooLong.body) bodyInput.current?.focus();
    else if (tooLong.situation) {
      if (situationDetails.current) situationDetails.current.open = true;
      situationInput.current?.focus();
    }
    return !invalid.subject && !invalid.body && !tooLong.subject && !tooLong.body && !tooLong.situation;
  }
  function clearPasteFeedback(field: InquiryInputField) {
    setPasteBlocked(current => current[field] ? { ...current, [field]: false } : current);
  }
  function guardPaste(event: ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>, field: InquiryInputField) {
    const input = event.currentTarget;
    if (inquiryPasteExceedsLimit(input.value, event.clipboardData.getData('text/plain'), input.selectionStart, input.selectionEnd, field)) {
      event.preventDefault();
      setPasteBlocked(current => ({ ...current, [field]: true }));
    } else clearPasteFeedback(field);
  }
  function openEmail(event: MouseEvent<HTMLAnchorElement>) {
    if (!validateDraft()) event.preventDefault();
  }
  const messageBody = composeInquiryBody(body, situation, context);
  const mailto = ready && !exceedsLimit ? createInquiryMailto(email, subject, messageBody) : undefined;
  const dirty = ready && (subject !== defaultSubject(topic) || body.length > 0 || situation.length > 0);
  dirtyRef.current = dirty;
  function updateContext() {
    let search = window.location.search;
    if (lastContextSearch.current === search) return;
    let key = inquiryDraftMemoryKey(document.documentElement.lang, search);
    if (inquiryReferenceExcluded(key)) {
      search = withoutInquiryContext(search);
      key = inquiryDraftMemoryKey(document.documentElement.lang, search);
      window.history.replaceState(externalHistoryData(window.history.state), '', `${window.location.pathname}${search}${window.location.hash}`);
    }
    // Other browsing parameters do not replace the active inquiry binding.
    if (key && key === draftMemoryKey.current && lastContextSearch.current !== null) {
      lastContextSearch.current = search;
      setContext(inquiryContextFromSearch(search));
      return;
    }
    const keepWrittenDraft = dirtyRef.current && lastContextSearch.current !== null && isSamePageInquirySearchHandoff(`${window.location.pathname}${lastContextSearch.current}`, `${window.location.pathname}${search}${window.location.hash}`);
    if (ready) rememberInquiryDraft(draftMemoryKey.current, latestDraft.current);
    draftMemoryKey.current = key;
    lastContextSearch.current = search;
    setPasteBlocked({ subject: false, body: false, situation: false });
    setErrors({ subject: false, body: false });
    const next = inquiryContextFromSearch(search);
    const saved = keepWrittenDraft ? latestDraft.current : recallInquiryDraft(key);
    const restored = saved && topics.includes(saved.topic) ? saved : null;
    const nextTopic = restored?.topic ?? (next && topics.includes(next.topic) ? next.topic : initialTopic);
    contextFocusPending.current = Boolean(next && next.id !== context?.id && window.location.hash === '#inquiry');
    setContext(next);
    setTopic(nextTopic);
    setSubject(restored?.subject ?? defaultSubject(nextTopic));
    setBody(restored?.body ?? '');
    setSituation(restored?.situation ?? '');
    if (subjectDetails.current) subjectDetails.current.open = Boolean(restored && restored.subject !== defaultSubject(nextTopic));
    if (situationDetails.current) situationDetails.current.open = Boolean(restored?.situation);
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
    url.search = withoutInquiryContext(url.search);
    // Excluding a reference moves this draft to its new binding and removes the
    // old copy, so history cannot resurrect a reference the writer excluded.
    excludeInquiryReference(draftMemoryKey.current);
    draftMemoryKey.current = inquiryDraftMemoryKey(document.documentElement.lang, url.search);
    rememberInquiryDraft(draftMemoryKey.current, latestDraft.current);
    lastContextSearch.current = url.search;
    window.history.replaceState(externalHistoryData(window.history.state), '', `${url.pathname}${url.search}${url.hash}`);
    topicInput.current?.focus({ preventScroll: true });
  }
  const copyMessage = copyPending ? '문의 준비 문구를 복사하고 있어요.' : copyStatus === 'success' ? '문의 준비 문구를 복사했어요.' : copyStatus === 'error' ? '자동 복사를 사용할 수 없어요. 제목과 작성 내용을 선택해 직접 복사하세요.' : '작성한 내용은 이 페이지에서 서버로 전송하거나 저장하지 않습니다.';

  return <section className={`inquiry-section section ${styles.composer}`} id="inquiry" tabIndex={-1} aria-labelledby="inquiry-title">
    <Suspense fallback={null}><InquiryContextObserver onLocation={updateContext} /></Suspense>
    <InquiryNavigationGuard dirty={dirty} locale="ko" onDiscard={() => { forgetInquiryDraft(draftMemoryKey.current); draftMemoryKey.current = null; dirtyRef.current = false; lastContextSearch.current = null; setSubject(defaultSubject(topic)); if (subjectDetails.current) subjectDetails.current.open = false; setBody(''); setSituation(''); setErrors({ subject: false, body: false }); setPasteBlocked({ subject: false, body: false, situation: false }); resetCopy(); }} />
    <div className={styles.intro}>
      <p className="eyebrow">BEFORE CONTACT</p>
      <h2 id="inquiry-title" className={styles.title} tabIndex={-1}>문의 전에 함께 정리해요</h2>
      <p className="lead">안내·콘텐츠에 관한 궁금한 점을 적어주세요.</p>
      <ol className={styles.steps} aria-label="이메일 문의 절차">
        <li><span aria-hidden="true">01</span>작성하기</li>
        <li><span aria-hidden="true">02</span>이메일 앱에서 확인</li>
        <li><span aria-hidden="true">03</span>전송하기</li>
      </ol>
    </div>
    <div className={`inquiry-template ${styles.card}`}>
      <fieldset className={styles.fields} disabled={!ready}>
        <legend className={styles.legend}>이메일 문의 작성</legend>
        <label htmlFor="inquiry-topic">문의 주제</label>
        <select ref={topicInput} id="inquiry-topic" value={topic} aria-describedby="inquiry-topic-scope" onChange={event => changeTopic(event.target.value)}>{topics.map(value => <option key={value}>{value}</option>)}</select>
        <InquiryScopeGuidance locale="ko" official={['OneAI·구독', '가입·구독', '노드', '스테이킹', '계정·도움'].includes(topic)} />
        <details ref={subjectDetails} className={styles.subject} id="inquiry-subject-details">
          <summary>
            <span className={styles.legend}>이메일 제목</span>
            <span className={styles.subjectSummary}>
              <span className={styles.subjectPreview} data-inquiry-subject-preview>{subject}</span>
              {subject === defaultSubject(topic) && <span className={styles.autoSubject} data-inquiry-auto-subject>자동 입력</span>}
            </span>
            <span className={styles.subjectEdit}>제목 수정</span>
          </summary>
          <label htmlFor="inquiry-subject">이메일 제목 <span className={styles.required}>필수</span></label>
          <input ref={subjectInput} id="inquiry-subject" data-inquiry-input type="text" required aria-required="true" maxLength={INQUIRY_INPUT_LIMITS.subject} value={subject} autoComplete="off" aria-invalid={errors.subject || subject.length > INQUIRY_INPUT_LIMITS.subject || undefined} aria-describedby={`inquiry-subject-count inquiry-subject-limit${errors.subject ? ' inquiry-subject-error' : ''}`} onPaste={event => guardPaste(event, 'subject')} onCompositionStart={() => clearPasteFeedback('subject')} onChange={event => { editDraft(); setSubject(event.target.value); clearPasteFeedback('subject'); setErrors(current => ({ ...current, subject: false })); resetCopy(); }} />
          <InquiryInputFeedback locale="ko" field="subject" inputId="inquiry-subject" value={subject} pasteBlocked={pasteBlocked.subject} />
          {errors.subject && <p className={styles.error} id="inquiry-subject-error">이메일 제목을 입력하세요.</p>}
        </details>
        {context && <div className={styles.reference} data-inquiry-context>
          <details key={context.searchQuery ?? context.id} className={styles.referenceDetails} data-inquiry-context-details>
            <summary><span><span className={styles.referenceLabel}>{context.searchQuery ? '함께 전달할 검색어' : context.videoUrl ? '함께 전달할 영상' : context.selection ? '함께 전달할 선택 조건' : '함께 전달할 참고 자료'}</span><span className={styles.referenceTitle}>{context.title}</span></span><ChevronDown size={16} aria-hidden="true" /></summary>
            <div className={styles.referenceContent}><a href={context.returnHref ?? context.sourceHref} data-inquiry-reference-link>{context.title}</a><p className={styles.referenceHint}>{context.searchQuery ? '이 검색어가 이메일·복사 문구에 포함됩니다.' : context.videoUrl ? '영상 제목·회차, 학습 페이지 주소와 YouTube 주소가 이메일·복사 문구에 포함됩니다.' : context.selection ? '선택한 조건과 안내 페이지 주소가 이메일·복사 문구에 포함됩니다.' : '이 자료의 제목과 경로가 이메일·복사 문구에 포함됩니다.'}</p></div>
          </details>
          <button type="button" aria-label="참고 자료 제외" title="참고 자료 제외" data-inquiry-context-remove onClick={removeContext}><X size={18} aria-hidden="true" /></button>
        </div>}
        <label htmlFor="inquiry-template">문의 본문 <span className={styles.required}>필수</span></label>
        <textarea ref={bodyInput} id="inquiry-template" data-inquiry-input required aria-required="true" maxLength={INQUIRY_INPUT_LIMITS.body} value={body} rows={6} placeholder="궁금한 내용을 자유롭게 적어주세요. 예: 노드 참여 전에 어떤 조건을 확인해야 하나요?" aria-invalid={errors.body || body.length > INQUIRY_INPUT_LIMITS.body || undefined} aria-describedby={`inquiry-template-count inquiry-template-limit${errors.body ? ' inquiry-body-error' : ''}`} onPaste={event => guardPaste(event, 'body')} onCompositionStart={() => clearPasteFeedback('body')} onChange={event => { editDraft(); setBody(event.target.value); clearPasteFeedback('body'); setErrors(current => ({ ...current, body: false })); resetCopy(); }} />
        <InquiryInputFeedback locale="ko" field="body" inputId="inquiry-template" value={body} pasteBlocked={pasteBlocked.body} />
        {errors.body && <p className={styles.error} id="inquiry-body-error">문의 본문을 입력하세요.</p>}
        <details ref={situationDetails} className={styles.situation} id="inquiry-situation-details">
          <summary>상세 상황 추가 <span className={styles.optional}>(선택)</span></summary>
          <label htmlFor="inquiry-situation">함께 전달할 상황</label>
          <p className={styles.situationHint} id="inquiry-situation-hint">필요할 때 이용한 서비스·발생 단계·시각·화면 문구 등을 적어주세요.</p>
          <textarea ref={situationInput} id="inquiry-situation" data-inquiry-input maxLength={INQUIRY_INPUT_LIMITS.situation} value={situation} rows={4} aria-invalid={situation.length > INQUIRY_INPUT_LIMITS.situation || undefined} aria-describedby="inquiry-situation-hint inquiry-situation-count inquiry-situation-limit" onPaste={event => guardPaste(event, 'situation')} onCompositionStart={() => clearPasteFeedback('situation')} onChange={event => { editDraft(); setSituation(event.target.value); clearPasteFeedback('situation'); resetCopy(); }} />
          <InquiryInputFeedback locale="ko" field="situation" inputId="inquiry-situation" value={situation} pasteBlocked={pasteBlocked.situation} />
        </details>
        <p className={styles.privacy}>개인키·복구 문구·비밀번호·인증번호는 적지 마세요.</p>
        <InquiryRecipient locale="ko" email={email} ready={ready} />
        <div className={styles.actions}>
          <a className="button" href={mailto} aria-describedby="inquiry-send-guidance" aria-disabled={!ready || exceedsLimit || undefined} tabIndex={ready ? undefined : -1} onClick={openEmail}>작성한 내용으로 이메일 열기</a>
          <p className={styles.sendGuidance} id="inquiry-send-guidance">이메일 앱에서 확인 후 직접 전송하세요. 자동 발송되지 않습니다.</p>
          <button className="button secondary copy-feedback-button" type="button" data-copy-status={copyStatus} disabled={!ready || copyPending} aria-busy={copyPending} onClick={() => { if (validateDraft()) void copy(`제목: ${subject}\n\n${messageBody}`); }}><span className="copy-feedback-icon"><LucianIcon name="copy" state={copyStatus === 'success' ? 'copied' : 'idle'} size={18} /></span>{copyPending ? '복사 중…' : copyStatus === 'success' ? '문의 문구 복사 완료' : '문의 문구 복사'}</button>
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
