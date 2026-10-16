'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { SearchPageContent } from './search-page-content';

function SearchQuerySync({ onQuery }: { onQuery: (query: string) => void }) {
  const searchParams = useSearchParams();
  const queries = searchParams.getAll('q');
  // Match the previous server page: repeated q values are not a single query.
  const query = queries.length === 1 ? queries[0].slice(0, 160) : '';
  useEffect(() => { onQuery(query); }, [onQuery, query]);
  return null;
}

export function SearchClient() {
  const [query, setQuery] = useState('');
  const [ready, setReady] = useState(false);
  const onQuery = useCallback((value: string) => { setQuery(value); setReady(true); }, []);
  // Keep the static form itself outside Suspense so delayed hydration does not
  // replace an input that a visitor has already focused or started typing into.
  return <>
    <SearchPageContent query={query} ready={ready} />
    <Suspense fallback={null}><SearchQuerySync onQuery={onQuery} /></Suspense>
  </>;
}
