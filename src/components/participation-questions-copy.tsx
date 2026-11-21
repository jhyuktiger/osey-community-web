'use client';

import { Copy, Check } from 'lucide-react';
import { useCopyFeedback } from './use-copy-feedback';
import styles from './participation-questions-copy.module.css';

export function ParticipationQuestionsCopy({ value }: { value: string }) {
  const { status, pending, copy } = useCopyFeedback();
  const message = status === 'success' ? '질문을 복사했어요.'
    : status === 'error' ? '자동 복사가 되지 않으면 아래 질문을 선택해 복사하세요.' : '';

  return <div className={styles.control} data-participation-copy>
    <button type="button" className="button secondary small" onClick={() => { void copy(value); }} disabled={pending} aria-busy={pending} data-copy-status={status}>
      {status === 'success' ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
      확인 질문 복사
    </button>
    <p role="status" aria-live="polite" aria-atomic="true" className={styles.status}>{message}</p>
    {status === 'error' && <textarea className={styles.questions} aria-label="확인할 질문" readOnly value={value} rows={5} onFocus={event => event.currentTarget.select()} />}
  </div>;
}
