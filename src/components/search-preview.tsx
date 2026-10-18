import type { SearchResult } from '@/lib/global-search';
import { createSearchPreview } from '@/lib/search-preview';
import styles from './search-preview.module.css';

export function SearchPreview({ result, query }: { result: SearchResult; query: string }) {
  const preview = createSearchPreview(result, query);
  if (!preview) return null;
  let cursor = 0;
  const parts = preview.ranges.map(({ start, end }) => {
    const before = preview.text.slice(cursor, start);
    cursor = end;
    return <span key={`${start}-${end}`}>{before}<mark>{preview.text.slice(start, end)}</mark></span>;
  });
  return <span className={styles.preview} data-search-preview="">{preview.leading && '…'}{parts}{preview.text.slice(cursor)}{preview.trailing && '…'}</span>;
}
