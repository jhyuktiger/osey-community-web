'use client';

import { Search, ArrowRight } from 'lucide-react';

export function HomeSearch() {
  return <form action="/search" method="get" role="search" className="home-search" onSubmit={event => {
    const query = new FormData(event.currentTarget).get('q');
    if (typeof query !== 'string') return;
    const request = new CustomEvent('odyssey:open-search', { cancelable: true, detail: { query } });
    if (!window.dispatchEvent(request)) event.preventDefault();
  }}><Search size={20} aria-hidden="true" /><label className="sr-only" htmlFor="home-search">궁금한 내용 검색</label><input id="home-search" name="q" type="search" maxLength={160} placeholder="노드, 가입, 스테이킹이 궁금하다면" /><button type="submit" aria-label="통합 검색"><ArrowRight size={22} aria-hidden="true" /></button></form>;
}
