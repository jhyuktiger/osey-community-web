'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { lessonSelfChecks } from '@/data/lesson-self-check';
import styles from './lesson-self-check.module.css';

export function LessonSelfCheck({ id }: { id: string }) {
  const instanceId = useId();
  const firstOption = useRef<HTMLInputElement>(null);
  const [enhanced, setEnhanced] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const check = Object.hasOwn(lessonSelfChecks, id) ? lessonSelfChecks[id] : undefined;

  useEffect(() => { setEnhanced(true); }, []);

  if (!check) return null;

  const result = selected === null ? null : selected === check.correctOptionId ? 'correct' : 'retry';

  return <details className={styles.check} data-self-check={id} data-enhanced={enhanced}>
    <summary>한 문제로 확인하기</summary>
    <div className={styles.content}>
      <p className={styles.optional}>선택하지 않아도 계속 읽을 수 있어요.</p>
      {enhanced ? <>
        <fieldset className={styles.options}>
          <legend>{check.question}</legend>
          {check.options.map((option, index) => <label key={option.id} className={styles.option} data-selected={selected === option.id}>
            <input
              ref={index === 0 ? firstOption : undefined}
              type="radio"
              name={`${instanceId}-answer`}
              value={option.id}
              checked={selected === option.id}
              onChange={() => setSelected(option.id)}
            />
            <span>{option.text}</span>
          </label>)}
        </fieldset>
        <div className={styles.feedback} role="status" aria-live="polite" aria-atomic="true">
          {result && <div data-self-check-result={result}>
            <p className={styles.result}><strong>{result === 'correct' ? '핵심을 짚었어요' : '설명을 다시 살펴보세요'}</strong></p>
            <p className={styles.explanation}>{check.explanation}</p>
          </div>}
        </div>
        {result && <div className={styles.actions}>
          <a href="#lesson-summary">설명 다시 읽기</a>
          <button type="button" data-self-check-reset onClick={() => {
            setSelected(null);
            firstOption.current?.focus({ preventScroll: true });
          }}>다시 고르기</button>
        </div>}
      </> : <>
        <p className={styles.question}>{check.question}</p>
        <details className={styles.answer} data-self-check-answer>
          <summary>답과 설명 보기</summary>
          <p className={styles.result}><strong>{check.options.find(option => option.id === check.correctOptionId)?.text}</strong></p>
          <p className={styles.explanation}>{check.explanation}</p>
          <a className={styles.summaryLink} href="#lesson-summary">설명 다시 읽기</a>
        </details>
      </>}
    </div>
  </details>;
}
