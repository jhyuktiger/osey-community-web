import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { Metadata } from 'next';
import { lessons } from '@/data/academy';
import { GuideLink, SourceNote } from '@/components/ui';
import { LessonProgress } from '@/components/lesson-progress';
import { LessonVisit } from '@/components/lesson-visit';
import { VideoPlayer } from '@/components/video-player';
import { ShareButton } from '@/components/share-button';
import { AcademyReturnLink } from '@/components/academy-return-link';
import { AcademyLessonIdentity } from '@/components/academy-lesson-identity';
import { AcademyLessonLink } from '@/components/academy-lesson-link';
export function generateStaticParams() { return lessons.map(({id})=>({id})); }
export async function generateMetadata({params}:{params:Promise<{id:string}>}):Promise<Metadata>{const {id}=await params;const lesson=lessons.find(value=>value.id===id);return {title:lesson ? `${lesson.id}. ${lesson.title}` : '학습 내용을 찾을 수 없습니다'};}
export default async function LessonPage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const index=lessons.findIndex(value=>value.id===id);
  const lesson=lessons[index]; if(!lesson)notFound();
  return <div className="container lesson-page"><LessonVisit id={id} /><AcademyReturnLink className="text-link back-link"><ArrowLeft size={17} aria-hidden="true" />OSEY Academy</AcademyReturnLink><div className="lesson-page-intro"><p className="eyebrow">EPISODE <AcademyLessonIdentity id={id} part="number"><span>{id}</span></AcademyLessonIdentity> / 08 · {lesson.category}</p><AcademyLessonIdentity id={id} part="title"><h1>{lesson.title}</h1></AcademyLessonIdentity><p className="lead">{lesson.subtitle}</p></div><VideoPlayer url={lesson.youtubeUrl} title={lesson.title} /><div className="lesson-body"><article className="reading" id="lesson-summary"><p className="eyebrow">LEARNING SUMMARY</p><h2>이번 이야기의 핵심</h2><ol className="key-points">{lesson.points.map((point,i)=><li key={point}><span>0{i+1}</span>{point}</li>)}</ol><p>{lesson.summary}</p><SourceNote pages={lesson.pages} /><LessonProgress key={id} id={id} /><ShareButton /></article><aside className="lesson-related"><p className="eyebrow">GO A LITTLE DEEPER</p><h2>함께 읽으면 좋아요</h2>{lesson.guides.map(guide=><GuideLink key={guide} id={guide} />)}<p className="small-note">이 페이지는 제공된 8편 구성안을 바탕으로 작성한 학습 요약입니다. 최종 영상 대본과 공개 상태는 별도로 확인합니다.</p></aside></div><nav className="lesson-pagination" aria-label="학습 순서">{index>0?<AcademyLessonLink id={lessons[index-1].id}><ArrowLeft size={20} aria-hidden="true" /><div><span>이전 이야기</span><strong>{lessons[index-1].title}</strong></div></AcademyLessonLink>:<Link href="/start"><ArrowLeft size={20} /><div><span>시작 가이드</span><strong>처음이라면 여기부터</strong></div></Link>}{index<lessons.length-1?<AcademyLessonLink id={lessons[index+1].id}><div><span>다음 이야기 · {lessons[index+1].id}</span><strong>{lessons[index+1].title}</strong></div><ArrowRight size={20} aria-hidden="true" /></AcademyLessonLink>:<Link href="/support"><div><span>학습 다음 단계</span><strong>궁금한 내용 확인하기</strong></div><ArrowRight size={20} /></Link>}</nav></div>;
}
