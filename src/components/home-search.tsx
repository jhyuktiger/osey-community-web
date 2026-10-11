'use client';
import { Search, ArrowRight } from 'lucide-react';
export function HomeSearch() {
  return <form action="/guides" role="search" className="home-search"><Search size={20} aria-hidden="true" /><label className="sr-only" htmlFor="home-search">궁금한 내용 검색</label><input id="home-search" name="q" type="search" maxLength={160} placeholder="노드, 가입, 스테이킹이 궁금하다면" /><button type="submit" aria-label="가이드 검색"><ArrowRight size={22} /></button></form>;
}
