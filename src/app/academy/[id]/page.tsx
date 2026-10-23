import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { Metadata } from 'next';
import { indexingMetadata } from '@/lib/indexing-policy';
import { lessons } from '@/data/academy';
import { guides } from '@/data/content';
import { AcademyReadingEntry } from '@/components/academy-reading-entry';
import { LearningPathReturn, LearningPathNavigation, DefaultLearningSequence } from '@/i18n/learning-path-navigation';
import { GuideLink, SourceNote } from '@/components/ui';
import { LessonProgress } from '@/components/lesson-progress';
import { LessonVisit } from '@/components/lesson-visit';
import { VideoPlayer } from '@/components/video-player';
import { AcademyMediaJumps } from '@/components/academy-media-jumps';
import { AcademyVideoNavigation } from '@/components/academy-video-navigation';
import { NodeLearningSummary } from '@/components/node-learning-summary';
import { inquiryContextHref, resolveInquiryContext } from '@/lib/inquiry-context';
import { getPublishedVideos } from '@/lib/academy-videos';
import { ShareButton } from '@/components/share-button';
import { AcademyReturnLink } from '@/components/academy-return-link';
import { AcademyLessonIdentity } from '@/components/academy-lesson-identity';
import { AcademyLessonLink } from '@/components/academy-lesson-link';
import summaryStyles from '@/i18n/summary-jump.module.css';
import supplementalStyles from './supplemental-video.module.css';
export function generateStaticParams() { return lessons.map(({id})=>({id})); }
export async function generateMetadata({params}:{params:Promise<{id:string}>}):Promise<Metadata>{const {id}=await params;const lesson=lessons.find(value=>value.id===id);return {...indexingMetadata(`/academy/${id}`),description:lesson?.subtitle,title:lesson ? `${lesson.id}. ${lesson.title}` : '학습 내용을 찾을 수 없습니다'};}
export default async function LessonPage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const index=lessons.findIndex(value=>value.id===id);
  const lesson=lessons[index]; if(!lesson)notFound();
  const videoInquiry = resolveInquiryContext(`video-${id}`);
  const lessonVideos = getPublishedVideos(lessons).filter(video => video.lessonId === id);
  const primaryVideo = lessonVideos.find(video => video.key === id);
  const supplementaryVideos = lessonVideos.filter(video => video.key !== id);
  const lessonTitles = lessons.map(({ id, title }) => ({ id, title }));
  const guideTitles = guides.map(({ id, title }) => ({ id, title }));
  return <div className="container lesson-page"><LessonVisit id={id} /><AcademyReadingEntry id={id} /><LearningPathReturn kind="lesson" id={id} locale="ko" fallback={<AcademyReturnLink className="text-link back-link"><ArrowLeft size={17} aria-hidden="true" />OSEY Academy</AcademyReturnLink>} /><div className="lesson-page-intro"><p className="eyebrow">학습 가이드 <AcademyLessonIdentity id={id} part="number"><span>{id}</span></AcademyLessonIdentity> / 08 · {lesson.category}</p><AcademyLessonIdentity id={id} part="title"><h1>{lesson.title}</h1></AcademyLessonIdentity><p className="lead">{lesson.subtitle}</p></div><AcademyMediaJumps videos={lessonVideos} /><VideoPlayer key={id} anchorId={primaryVideo ? `video-${primaryVideo.episodeLabel}` : undefined} durationSeconds={primaryVideo?.durationSeconds} episodeLabel={primaryVideo?.episodeLabel} titleAlreadyShown={primaryVideo?.title === `${lesson.title} | EP.${primaryVideo?.episodeLabel}`} url={lesson.youtubeUrl} title={lesson.videoTitle || lesson.title} aspect={lesson.videoAspect} originalLanguage={lesson.videoOriginalLanguage} inquiryHref={videoInquiry ? inquiryContextHref(videoInquiry.id) : undefined} /><AcademyVideoNavigation id={id} />{supplementaryVideos.map(video => {
    const inquiry = resolveInquiryContext(`video-${video.key}`);
    return <section key={video.key} id={`video-${video.episodeLabel}`} className={supplementalStyles.section} tabIndex={-1} aria-label={video.title} data-supplementary-video={video.key}>
      <VideoPlayer durationSeconds={video.durationSeconds} url={video.youtubeUrl} title={video.title} aspect={video.aspect} originalLanguage={video.originalLanguage} languageLabelId={`video-original-language-${video.episodeLabel}`} inquiryHref={inquiry ? inquiryContextHref(inquiry.id) : undefined} />
      {video.summary && <p className={supplementalStyles.summary}>{video.summary}</p>}
      <AcademyVideoNavigation id={video.key} />
    </section>;
  })}<div className="lesson-body"><article className={`reading ${summaryStyles.target}`} id="lesson-summary" tabIndex={-1}><p className="eyebrow">LEARNING SUMMARY</p><h2>이번 이야기의 핵심</h2><>{id==='05' ? <NodeLearningSummary /> : <><ol className="key-points">{lesson.points.map((point,i)=><li key={point}><span>0{i+1}</span>{point}</li>)}</ol><p>{lesson.summary}</p></>}</><SourceNote pages={lesson.pages} /><LessonProgress key={id} id={id} /><ShareButton /></article><aside className="lesson-related"><p className="eyebrow">GO A LITTLE DEEPER</p><h2>함께 읽으면 좋아요</h2>{lesson.guides.map(guide=><GuideLink key={guide} id={guide} />)}<p className="small-note">{lesson.youtubeUrl ? '학습 요약은 제공된 자료를 바탕으로 정리했으며, 공개 영상의 대본과는 다를 수 있습니다.' : '이 페이지는 제공된 8편 구성안을 바탕으로 작성한 학습 요약입니다. 영상은 공개되면 연결합니다.'}</p></aside></div><LearningPathNavigation kind="lesson" id={id} locale="ko" lessons={lessonTitles} guides={guideTitles} /><DefaultLearningSequence kind="lesson" id={id}><nav className="lesson-pagination" aria-label="학습 가이드 순서">{index>0?<AcademyLessonLink id={lessons[index-1].id} intent="reading"><ArrowLeft size={20} aria-hidden="true" /><div><span>이전 학습 가이드</span><strong>{lessons[index-1].title}</strong></div></AcademyLessonLink>:<Link href="/start"><ArrowLeft size={20} /><div><span>시작 가이드</span><strong>처음이라면 여기부터</strong></div></Link>}{index<lessons.length-1?<AcademyLessonLink id={lessons[index+1].id} intent="reading"><div><span>다음 학습 가이드 · {lessons[index+1].id}</span><strong>{lessons[index+1].title}</strong></div><ArrowRight size={20} aria-hidden="true" /></AcademyLessonLink>:<Link href="/start#participation-checklist" className="text-link"><div><span>다음으로 확인할 것</span><strong>참여 전 확인 목록</strong></div><ArrowRight size={20} aria-hidden="true" /></Link>}</nav>{index===lessons.length-1&&<p className="small-note"><Link href="/support#official-links" className="text-link">공식 자료·링크 확인<ArrowRight size={17} aria-hidden="true" /></Link></p>}</DefaultLearningSequence></div>;
}
