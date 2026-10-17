'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Check, Clipboard } from 'lucide-react';
import { createInquiryMailto } from '@/lib/inquiry-email';
import { useCopyFeedback } from './use-copy-feedback';
import styles from './inquiry-composer.module.css';
import './action-feedback.css';

const preparation = ['어떤 서비스에서 생긴 일인지 확인했어요.', '안내 자료의 날짜와 내 이용 시점을 대조했어요.', '발생 단계와 현재 표시된 상태를 정리했어요.', '개인키·복구 문구·인증번호를 제외했어요.'];
const defaultSubject = (topic: string) => `[OSEY 문의] ${topic}`;
const defaultBody = (topic: string) => `문의 주제: ${topic}\n이용한 서비스: [서비스 이름]\n발생 단계: [가입 / 구매 / 예치 / 내역 확인 등]\n발생 시각: [날짜와 시각]\n현재 표시된 상태: [화면 문구]\n확인한 안내 자료: [제목과 작성일]\n궁금한 점: [확인할 내용을 간단히 정리]\n\n개인키, 복구 문구, 비밀번호, 인증번호는 포함하지 않습니다.`;

export function InquiryComposer({ email, topics }: { email: string; topics: string[] }) {
  const initialTopic = topics.includes('가입·구독') ? '가입·구독' : topics[0];
  const [ready, setReady] = useState(false);
  const [topic, setTopic] = useState(initialTopic);
  const [subject, setSubject] = useState(defaultSubject(initialTopic));
  const [body, setBody] = useState(defaultBody(initialTopic));
  const [checked, setChecked] = useState<number[]>([]);
  const [errors, setErrors] = useState({ subject: false, body: false });
  const subjectInput = useRef<HTMLInputElement>(null);
  const bodyInput = useRef<HTMLTextAreaElement>(null);
  const { status: copyStatus, pending: copyPending, copy, reset: resetCopy } = useCopyFeedback();
  useEffect(() => { setReady(true); }, []);

  function changeTopic(next: string) {
    setSubject(current => current === defaultSubject(topic) ? defaultSubject(next) : current);
    setBody(current => current === defaultBody(topic) ? defaultBody(next) : current);
    setTopic(next);
    resetCopy();
  }
  function openEmail(event: MouseEvent<HTMLAnchorElement>) {
    const invalid = { subject: !subject.trim(), body: !body.trim() };
    setErrors(invalid);
    if (!ready || invalid.subject || invalid.body) {
      event.preventDefault();
      if (invalid.subject) subjectInput.current?.focus();
      else if (invalid.body) bodyInput.current?.focus();
    }
  }
  const mailto = ready ? createInquiryMailto(email, subject, body) : undefined;
  const copyMessage = copyPending ? '문의 준비 문구를 복사하고 있어요.' : copyStatus === 'success' ? '문의 준비 문구를 복사했어요. 이메일 앱에 붙여넣어 직접 전송하세요.' : copyStatus === 'error' ? '자동 복사를 사용할 수 없어요. 제목과 본문을 선택해 직접 복사하세요.' : '제목과 본문은 이 기기에만 머물며, 이 페이지에서 서버로 전송하지 않습니다.';

  return <section className={`inquiry-section section ${styles.composer}`} id="inquiry" tabIndex={-1} aria-labelledby="inquiry-title">
    <div className={styles.intro}>
      <p className="eyebrow">BEFORE CONTACT</p>
      <h2 id="inquiry-title">문의 전에 함께 정리해요</h2>
      <p className="lead">문의 제목과 본문을 작성하면 이메일 앱에 채워 열어요. 이메일 앱에서 내용을 확인한 뒤 직접 전송하세요.</p>
    </div>
    <div className={`inquiry-template ${styles.card}`}>
      <fieldset className={styles.fields} disabled={!ready}>
        <legend className={styles.legend}>이메일 문의 작성</legend>
        <label htmlFor="inquiry-topic">문의 주제</label>
        <select id="inquiry-topic" value={topic} onChange={event => changeTopic(event.target.value)}>{topics.map(value => <option key={value}>{value}</option>)}</select>
        <label htmlFor="inquiry-subject">이메일 제목</label>
        <input ref={subjectInput} id="inquiry-subject" type="text" maxLength={120} value={subject} autoComplete="off" aria-invalid={errors.subject || undefined} aria-describedby={errors.subject ? 'inquiry-subject-error' : undefined} onChange={event => { setSubject(event.target.value); setErrors(current => ({ ...current, subject: false })); resetCopy(); }} />
        {errors.subject && <p className={styles.error} id="inquiry-subject-error">이메일 제목을 입력하세요.</p>}
        <label htmlFor="inquiry-template">문의 본문</label>
        <textarea ref={bodyInput} id="inquiry-template" maxLength={4000} value={body} rows={12} aria-invalid={errors.body || undefined} aria-describedby={errors.body ? 'inquiry-body-error' : undefined} onChange={event => { setBody(event.target.value); setErrors(current => ({ ...current, body: false })); resetCopy(); }} />
        {errors.body && <p className={styles.error} id="inquiry-body-error">문의 본문을 입력하세요.</p>}
        <p className={styles.recipient}>받는 사람 <a href={mailto} onClick={openEmail}>{email}</a><br />이 사이트의 안내·콘텐츠 문의 창구입니다.<br />이 페이지에서는 자동으로 발송하지 않습니다.</p>
        <div className={styles.actions}>
          <a className="button" href={mailto} aria-disabled={!ready || undefined} tabIndex={ready ? undefined : -1} onClick={openEmail}>작성한 내용으로 이메일 열기</a>
          <button className="button secondary copy-feedback-button" type="button" data-copy-status={copyStatus} disabled={!ready || copyPending} aria-busy={copyPending} onClick={() => copy(`제목: ${subject}\n\n${body}`)}><span className="copy-feedback-icon">{copyStatus === 'success' ? <Check size={18} aria-hidden="true" /> : <Clipboard size={18} aria-hidden="true" />}</span>{copyPending ? '복사 중…' : copyStatus === 'success' ? '문의 문구 복사 완료' : '문의 문구 복사'}</button>
        </div>
      </fieldset>
      <p className="inquiry-copy-status" role="status" aria-live="polite" aria-atomic="true">{copyMessage}</p>
      <p className={styles.guidance}>이메일 앱이 열리지 않거나 긴 본문이 빠지면 ‘문의 문구 복사’ 후 이메일 앱에 붙여넣으세요. 제목과 본문을 확인한 뒤 직접 전송합니다.</p>
      <noscript><p className={styles.guidance}>JavaScript가 꺼져 있어 문의 내용을 이 페이지에서 작성할 수 없고, 이메일 앱에도 자동으로 채워지지 않아요. <a href={`mailto:${email}`}>운영 이메일 열기</a>로 이동해 제목과 본문을 직접 작성하고 전송하세요.</p></noscript>
    </div>
    <details className={styles.preparation}>
      <summary>준비 체크 <span className={styles.optional}>(선택)</span><span className={`inquiry-status ${styles.count}`} role="status">{checked.length} / {preparation.length} 항목 확인</span></summary>
      <div className="inquiry-checklist">{preparation.map((item, index) => <label key={item}><input type="checkbox" disabled={!ready} checked={checked.includes(index)} onChange={() => setChecked(current => current.includes(index) ? current.filter(value => value !== index) : [...current, index])} /><span>{item}</span></label>)}</div>
    </details>
  </section>;
}
