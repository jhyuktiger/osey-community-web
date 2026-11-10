import { ProjectOpeningNote } from '@/i18n/project-opening-note';
import { ProjectReadingUpdate } from '@/components/project-reading-update';
import Link from '@/i18n/document-link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { Metadata } from 'next';
import { indexingMetadata } from '@/lib/indexing-policy';
import { sharedOpenGraph } from '@/lib/site-metadata';
import { lessons } from '@/data/academy';
import { guides } from '@/data/content';
import { AcademyReadingEntry } from '@/components/academy-reading-entry';
import { LearningPathReturn, LearningPathNavigation, DefaultLearningSequence } from '@/i18n/learning-path-navigation';
import { GuideLink, SourceNote } from '@/components/ui';
import { LessonProgress } from '@/components/lesson-progress';
import { LessonSelfCheck } from '@/components/lesson-self-check';
import { LessonVisit } from '@/components/lesson-visit';
import { VideoPlayer } from '@/components/video-player';
import { AcademyMediaJumps } from '@/components/academy-media-jumps';
import { AcademyVideoNavigation } from '@/components/academy-video-navigation';
import { AcademyLessonFooter } from '@/components/academy-lesson-footer';
import { AcademyReadingContinuation } from '@/components/academy-reading-continuation';
import { AcademySummaryVideoReturn } from '@/components/academy-summary-video-return';
import { NodeLearningSummary } from '@/components/node-learning-summary';
import { BotComputingScheduleNotice } from '@/components/bot-computing-schedule-notice';
import { BeginnerLearningSummary } from '@/components/beginner-learning-summary';
import { RelatedFaqs } from '@/components/related-faqs';
import { SourcePdfLink } from '@/components/source-pdf-link';
import { headquartersLessonPages } from '@/data/resources';
import { beginnerLearningSummaries } from '@/data/beginner-learning-summary';
import { nodeLearningSummary } from '@/data/node-learning-summary';
import { LessonReadingHeading } from '@/i18n/lesson-reading-heading';
import { LessonEntryStage } from '@/i18n/lesson-entry-stage';
import { inquiryContextHref, resolveInquiryContext } from '@/lib/inquiry-context';
import { getPublishedVideos } from '@/lib/academy-videos';
import { ShareButton } from '@/components/share-button';
import { AcademyReturnLink } from '@/components/academy-return-link';
import { AcademyLessonIdentity } from '@/components/academy-lesson-identity';
import { AcademyLessonLink } from '@/components/academy-lesson-link';
import beginnerStyles from '@/components/beginner-learning-summary.module.css';
import pathStyles from '@/i18n/learning-path-navigation.module.css';
import supplementalStyles from './supplemental-video.module.css';
import introductionStyles from './introduction-questions.module.css';
export function generateStaticParams() { return lessons.map(({id})=>({id})); }
export async function generateMetadata({params}:{params:Promise<{id:string}>}):Promise<Metadata>{
  const {id}=await params;
  const lesson=lessons.find(value=>value.id===id);
  const title=id==='01' ? '오디세이 프로젝트 소개 영상 · EP.01' : lesson ? `${lesson.id}. ${lesson.title}` : '학습 내용을 찾을 수 없습니다';
  const description=id==='01' ? '오디세이 프로젝트 소개 영상 EP.01에서 BOT Chain·CaryPact·ODYSSEY와 OneAI의 역할을 살펴보세요. 한국어 영상 1분 41초와 학습 요약·자료 출처를 함께 제공합니다.' : lesson?.subtitle;
  return {...indexingMetadata(`/academy/${id}`),title,description,...(id==='01' ? {openGraph:{...sharedOpenGraph,title,description}} : {})};
}
export default async function LessonPage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const index=lessons.findIndex(value=>value.id===id);
  const lesson=lessons[index]; if(!lesson)notFound();
  const beginnerSummary = beginnerLearningSummaries[id];
  const readingTitle = beginnerSummary?.title ?? (id === '05' ? nodeLearningSummary.title : lesson.title);
  const videoInquiry = resolveInquiryContext(`video-${id}`);
  const lessonVideos = getPublishedVideos(lessons).filter(video => video.lessonId === id);
  const primaryVideo = lessonVideos.find(video => video.key === id);
  const supplementaryVideos = lessonVideos.filter(video => video.key !== id);
  // First publication time and thumbnail verified from the official EP.01 watch
  // page; retained evidence: assets/content/academy-ep01-search-metadata-source.json.
  const videoStructuredData = id==='01' && primaryVideo ? {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: primaryVideo.title,
    description: lesson.summary,
    thumbnailUrl: ['https://i.ytimg.com/vi/lgdE_U85d4I/maxresdefault.jpg'],
    uploadDate: '2026-10-18T16:00:13-07:00',
    duration: `PT${primaryVideo.durationSeconds}S`,
    embedUrl: 'https://www.youtube-nocookie.com/embed/lgdE_U85d4I',
    inLanguage: 'ko',
  } : null;
  const lessonTitles = lessons.map(({ id, title }) => ({ id, title }));
  const guideTitles = guides.map(({ id, title }) => ({ id, title }));
  const readingContinuation = <AcademyReadingContinuation id={id} locale="ko" lessons={lessonTitles} guides={guideTitles} />;
  return <div className="container lesson-page">{videoStructuredData && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(videoStructuredData).replace(/</g, '\\u003c') }} />}<LessonVisit id={id} /><AcademyReadingEntry id={id} /><LearningPathReturn kind="lesson" id={id} locale="ko" fallback={<AcademyReturnLink id={id} className="text-link back-link"><ArrowLeft size={17} aria-hidden="true" />OSEY Academy</AcademyReturnLink>} /><div className="lesson-page-intro"><LessonEntryStage id={id} locale="ko">학습 가이드 <AcademyLessonIdentity id={id} part="number"><span>{id}</span></AcademyLessonIdentity> / 08 · {lesson.category}</LessonEntryStage><AcademyLessonIdentity id={id} part="title"><h1>{lesson.title}</h1></AcademyLessonIdentity><p className="lead">{lesson.subtitle}</p></div><AcademyMediaJumps videos={lessonVideos} /><VideoPlayer key={id} anchorId={primaryVideo ? `video-${primaryVideo.episodeLabel}` : undefined} durationSeconds={primaryVideo?.durationSeconds} episodeLabel={primaryVideo?.episodeLabel} shortTitle={primaryVideo?.shortTitle} navigation={primaryVideo ? <AcademyVideoNavigation id={primaryVideo.key} /> : undefined} titleAlreadyShown={primaryVideo?.title === `${lesson.title} | EP.${primaryVideo?.episodeLabel}`} url={lesson.youtubeUrl} title={lesson.videoTitle || lesson.title} aspect={lesson.videoAspect} originalLanguage={lesson.videoOriginalLanguage} inquiryHref={videoInquiry ? inquiryContextHref(videoInquiry.id) : undefined} />{supplementaryVideos.map(video => {
    const inquiry = resolveInquiryContext(`video-${video.key}`);
    return <section key={video.key} id={`video-${video.episodeLabel}`} className={supplementalStyles.section} tabIndex={-1} aria-label={video.title} data-supplementary-video={video.key}>
      <VideoPlayer episodeLabel={video.episodeLabel} shortTitle={video.shortTitle} navigation={<AcademyVideoNavigation id={video.key} />} durationSeconds={video.durationSeconds} url={video.youtubeUrl} title={video.title} aspect={video.aspect} originalLanguage={video.originalLanguage} languageLabelId={`video-original-language-${video.episodeLabel}`} inquiryHref={inquiry ? inquiryContextHref(inquiry.id) : undefined} />
      {video.summary && <p className={supplementalStyles.summary}>{video.summary}</p>}
    </section>;
  })}<div className="lesson-body"><article className="reading"><LessonReadingHeading id={id} title={readingTitle} locale="ko"><AcademySummaryVideoReturn id={id} videos={lessonVideos} /></LessonReadingHeading>{['01', '02', '08'].includes(id) && <ProjectOpeningNote locale="ko" />}{id==='05' ? <><NodeLearningSummary /><BotComputingScheduleNotice locale="ko" id="academy-bot-computing-schedule" compact />{readingContinuation}</> : beginnerSummary ? <><BeginnerLearningSummary id={id} summary={beginnerSummary} />{readingContinuation}<details className={beginnerStyles.details} data-technical-details><summary>자료의 상세 설명</summary><div>{beginnerSummary.detailNotes?.map(note => <p key={note} data-beginner-detail-note>{note}</p>)}<ol className="key-points">{lesson.points.map((point,i)=><li key={point}><span>0{i+1}</span>{point}</li>)}</ol><p>{lesson.summary}</p>{id==='01' && <section className={introductionStyles.questions} aria-labelledby="introduction-questions-title" data-academy-introduction-questions>
      <h2 id="introduction-questions-title">프로젝트별 역할</h2>
      <p className="small-note">공개 자료·V5 발표자료와 본사 Q&A(2026년 10월 기준)를 대조한 내용이며, 영상 대본은 아닙니다.</p>
      <h3>BOT Chain의 기반 기술</h3>
      <p>BOT Chain은 AI 서비스와 분산 컴퓨팅 생태계의 기반으로 소개되는 블록체인 네트워크입니다. EVM 호환 네트워크와 개발 문서를 공개하고 있습니다.</p>
      <h3>CaryPact와 ODYSSEY의 관계</h3>
      <p>CaryPact는 여러 곳의 컴퓨터 연산 자원을 연결하는 서비스를 지향하며, BOT Chain 공식 로드맵에서 첫 대표 서비스로 소개됩니다. 본사 Q&A 제1장 2번(PDF 1쪽)은 CA(Carrypack)를 첫 생태계, ODYSSEY를 BOT Chain 위의 두 번째 핵심 생태계 A2로 설명합니다. V5가 제시한 ODYSSEY의 역할은 사용자·교육·커뮤니티와 AI 서비스의 연결입니다. 이 관계 설명과 현재 서비스의 제공 범위는 구분해 확인하세요.</p>
      <Link href="/guides/botchain-carypact" className="text-link">BOT Chain·CaryPact 공개 자료 확인<ArrowRight size={17} aria-hidden="true" /></Link>
      <h3>OneAI의 서비스 방향</h3>
      <p>OneAI는 질문·문서 작업·창작에 맞는 여러 AI 모델과 도구, AI 에이전트를 연결하는 서비스로 제시됩니다. EP.01은 이 구상을 소개하며, 현재 이용할 수 있는 기능과 출시 일정은 별도로 확인해야 합니다.</p>
      <Link href="/guides/project-overview" className="text-link">ODYSSEY·OneAI 역할과 출처 확인<ArrowRight size={17} aria-hidden="true" /></Link>
    </section>}</div></details></> : <><ol className="key-points">{lesson.points.map((point,i)=><li key={point}><span>0{i+1}</span>{point}</li>)}</ol><p>{lesson.summary}</p>{readingContinuation}</>}<SourceNote pages={lesson.pages} sourceLabel={beginnerSummary || id === '05' ? '발표자료 근거 보기' : undefined} showQualification={!beginnerSummary && id !== '05'} /><SourcePdfLink resourceId="headquarters-qa" page={headquartersLessonPages[id]} label="본사 Q&A · 2026년 10월 기준 원문" />{lesson.readingUpdates?.map(update => <ProjectReadingUpdate key={update.id} update={update} separateFromVideo />)}<RelatedFaqs lessonId={id} /><LessonSelfCheck key={`self-check-${id}`} id={id} /><LessonProgress key={`progress-${id}`} id={id} locale="ko" lessons={lessonTitles} guides={guideTitles} /><ShareButton /></article><aside className="lesson-related"><details className={pathStyles.relatedDetails} data-lesson-details><summary>관련 상세 가이드</summary><div>{lesson.guides.map(guide=><GuideLink key={guide} id={guide} />)}</div></details><p className="small-note">{lesson.youtubeUrl ? '학습 요약은 제공된 자료를 바탕으로 정리했으며, 공개 영상의 대본과는 다를 수 있습니다.' : '이 페이지는 제공된 8편 구성안을 바탕으로 작성한 학습 요약입니다. 영상은 공개되면 연결합니다.'}</p></aside></div><AcademyLessonFooter id={id} videos={lessonVideos.map(video => ({ key: video.key, navigation: <AcademyVideoNavigation id={video.key} placement="footer" /> }))} readingNavigation={<><LearningPathNavigation kind="lesson" id={id} locale="ko" lessons={lessonTitles} guides={guideTitles} /><DefaultLearningSequence kind="lesson" id={id}><nav className="lesson-pagination" aria-label="학습 가이드 순서">{index>0?<AcademyLessonLink id={lessons[index-1].id} intent="reading"><ArrowLeft size={20} aria-hidden="true" /><div><span>이전 학습 가이드</span><strong>{lessons[index-1].title}</strong></div></AcademyLessonLink>:<Link href="/start"><ArrowLeft size={20} /><div><span>시작 가이드</span><strong>처음이라면 여기부터</strong></div></Link>}{index<lessons.length-1?<AcademyLessonLink id={lessons[index+1].id} intent="reading"><div><span>다음 학습 가이드 · {lessons[index+1].id}</span><strong>{lessons[index+1].title}</strong></div><ArrowRight size={20} aria-hidden="true" /></AcademyLessonLink>:<Link href="/start#participation-checklist" className="text-link"><div><span>다음으로 확인할 것</span><strong>참여 전 확인 목록</strong></div><ArrowRight size={20} aria-hidden="true" /></Link>}</nav>{index===lessons.length-1&&<p className="small-note"><Link href="/support#official-links" className="text-link">공식 자료·링크 확인<ArrowRight size={17} aria-hidden="true" /></Link></p>}</DefaultLearningSequence></>} /></div>;
}
