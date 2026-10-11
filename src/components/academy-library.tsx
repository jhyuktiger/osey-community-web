'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, Search, BookOpen } from 'lucide-react';
import { lessons } from '@/data/academy';
import { matchesQuery } from '@/lib/search';
export function AcademyLibrary() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('전체');
  const results = lessons.filter(lesson => (category === '전체' || lesson.category === category) && matchesQuery([lesson.title, lesson.subtitle, ...lesson.points, lesson.summary].join(' '), query));
  return <section className="academy-curriculum" aria-labelledby="curriculum-title"><div className="section-heading"><div><p className="eyebrow">THE LEARNING PATH</p><h2 id="curriculum-title">하나씩, 차근차근.</h2></div><p>01부터 순서대로 읽거나, 궁금한 주제를 골라보세요.</p></div><div className="academy-tools"><div className="filter-pills" aria-label="학습 주제">{['전체','프로젝트','ODS·참여','사업 구상'].map(value=><button key={value} aria-pressed={category===value} onClick={()=>setCategory(value)}>{value}</button>)}</div><div className="search-field"><Search size={18} aria-hidden="true" /><label className="sr-only" htmlFor="academy-search">학습 내용 검색</label><input id="academy-search" type="search" maxLength={160} placeholder="궁금한 학습 내용 검색" value={query} onChange={event=>setQuery(event.target.value)} /></div></div><p className="result-count" role="status">학습 내용 <strong>{results.length}</strong> / 8편</p><div className="lesson-list">{results.map(lesson=><article key={lesson.id}><span className="lesson-index">{lesson.id}</span><div><p className="lesson-category">{lesson.category}</p><h3><Link href={`/academy/${lesson.id}`}>{lesson.title}</Link></h3><p>{lesson.subtitle}</p></div><div className="lesson-availability"><span>영상 준비 중</span><Link className="text-link" href={`/academy/${lesson.id}`}><BookOpen size={15} aria-hidden="true" />내용 읽기<ArrowUpRight size={17} aria-hidden="true" /></Link></div></article>)}</div>{!results.length&&<div className="empty-state"><h3>일치하는 학습 내용이 없어요.</h3><p>다른 검색어를 사용하거나 전체 주제로 돌아가 보세요.</p><button className="button secondary" onClick={()=>{setQuery('');setCategory('전체');}}>검색 초기화</button></div>}</section>;
}
