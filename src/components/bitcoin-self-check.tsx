'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { BitcoinLesson } from '@/data/bitcoin-academy';
import styles from './bitcoin-self-check.module.css';

export function BitcoinSelfCheck({ id, check }: { id: string; check: BitcoinLesson['check'] }) {
  const instanceId = useId();
  const firstOption = useRef<HTMLInputElement>(null);
  const [enhanced, setEnhanced] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  useEffect(() => { setEnhanced(true); }, []);
  const correct = selected === check.correct;
  return <details className={styles.check} data-bitcoin-self-check={id}>
    <summary>한 문제로 확인하기</summary>
    <div className={styles.content}>
      <p className={styles.optional}>선택하지 않아도 계속 읽을 수 있어요.</p>
      {enhanced ? <>
        <fieldset className={styles.options}>
          <legend>{check.question}</legend>
          {check.options.map((option, index) => <label key={option} className={styles.option} data-selected={selected === index}>
            <input ref={index === 0 ? firstOption : undefined} type="radio" name={`${instanceId}-answer`} checked={selected === index} onChange={() => setSelected(index)} />
            <span>{option}</span>
          </label>)}
        </fieldset>
        <div role="status" aria-live="polite" aria-atomic="true">{selected !== null && <div data-bitcoin-check-result={correct ? 'correct' : 'retry'}>
          <p className={styles.result}><strong>{correct ? '핵심을 짚었어요' : '설명을 다시 살펴보세요'}</strong></p><p className={styles.explanation}>{check.explanation}</p>
        </div>}</div>
        {selected !== null && <div className={styles.actions}><a href="#bitcoin-answer">설명 다시 읽기</a><button type="button" onClick={() => { setSelected(null); firstOption.current?.focus({ preventScroll: true }); }}>다시 고르기</button></div>}
      </> : <><p className={styles.question}>{check.question}</p><details className={styles.answer}><summary>답과 설명 보기</summary><p className={styles.result}><strong>{check.options[check.correct]}</strong></p><p className={styles.explanation}>{check.explanation}</p><a className={styles.summaryLink} href="#bitcoin-answer">설명 다시 읽기</a></details></>}
    </div>
  </details>;
}
