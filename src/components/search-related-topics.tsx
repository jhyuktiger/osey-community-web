import type { RelatedSearch } from '@/lib/global-search';
import styles from './search-related-topics.module.css';

/** Suggestions initiate a new search; they never navigate as an original result. */
export function SearchRelatedTopics({ choices, onChoose }: { choices: RelatedSearch[]; onChoose?: (query: string) => void }) {
  if (!choices.length) return null;
  return <div className={styles.topics} data-search-related-topics>
    <h3 className={styles.label}>관련 주제로 새로 검색</h3>
    <p className={styles.help}>선택한 주제로 검색어를 바꿉니다.</p>
    <ul>{choices.map(choice => <li key={choice.id}>{onChoose
      ? <button type="button" onClick={() => onChoose(choice.query)}>{choice.title}</button>
      : <a href={`/search?q=${encodeURIComponent(choice.query)}`}>{choice.title}</a>
    }</li>)}</ul>
  </div>;
}
