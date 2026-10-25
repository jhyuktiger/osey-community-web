import type { BeginnerLearningSummaryCopy } from '@/data/beginner-learning-summary';
import styles from './beginner-learning-summary.module.css';

export function BeginnerLearningSummary({ id, summary }: { id: string; summary: BeginnerLearningSummaryCopy }) {
  return <div className={styles.summary} data-beginner-summary={id}>
    <p className={styles.answer}>{summary.answer}</p>
    <section className={styles.example} aria-labelledby={`beginner-example-${id}`}>
      <h3 id={`beginner-example-${id}`}>예를 들어</h3>
      <p>{summary.example}</p>
    </section>
    <p className={styles.scope}>{summary.scope}</p>
  </div>;
}
