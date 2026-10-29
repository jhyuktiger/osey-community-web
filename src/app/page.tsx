import { LatestAcademyVideoLink } from '@/components/latest-academy-video-link';
import { MediaLanguageLabel } from '@/i18n/media-language';
import { LucianIcon } from '@/i18n/lucian-icon';
import { lessons } from '@/data/academy';
import type { Metadata } from 'next';
import { indexingMetadata } from '@/lib/indexing-policy';
import { academyResultHref } from '@/lib/academy-return';
import Link from 'next/link';
import { IntentLink } from '@/components/intent-link';
import Image from 'next/image';
import { ArrowRight, ArrowUpRight, BookOpen, Layers, Compass } from 'lucide-react';
import { ButtonLink, GuideLink } from '@/components/ui';
import { HomeSearch } from '@/components/home-search';
import { OseyFeatureImage } from '@/components/osey-feature-image';
import { HomeJourney, HomeJourneyWord } from '@/components/home-journey';
import { HomeRecentLearning } from '@/components/home-recent-learning';
import { AcademyRecentVideoLink } from '@/components/academy-video-shortcuts';
import { PresenceStatus } from '@/components/presence-status';
import { ContentLibrarySummary } from '@/components/content-library-summary';
import { PublishedVideoList } from '@/components/published-video-list';
import { CommunityContact } from '@/components/community-contact';
import styles from './page.module.css';
import ecosystemStyles from './home-ecosystem.module.css';
export const metadata: Metadata = indexingMetadata('/');
export default function Home() {
  const firstLesson = lessons[0];
  return <div className={`home-page ${styles.home}`}>
    <div className="container"><section className="home-hero" aria-labelledby="home-title"><div className="hero-copy"><p className="eyebrow"><span className="eyebrow-dot" /> A COMMUNITY FOR YOUR NEXT CHAPTER</p><h1 id="home-title">이해에서 시작되는<br />새로운 <HomeJourneyWord /></h1><p className="hero-lead">ODYSSEY는 사람과 AI 서비스를 잇는 사업 구상입니다.<br />OSEY의 영상과 글로 핵심과 참여 조건을 알아보세요.</p><div className="hero-actions"><ButtonLink href="/start">처음 시작하기</ButtonLink><IntentLink className="text-link" href="/about">프로젝트 소개<ArrowUpRight size={18} aria-hidden="true" /></IntentLink></div><HomeSearch /><HomeJourney /><LatestAcademyVideoLink /><HomeRecentLearning /><AcademyRecentVideoLink /></div>
    <div className={styles.featureColumn} data-home-academy><PresenceStatus locale="ko" /><Link className={`hero-feature ${styles.learningFeature}`} href={academyResultHref(firstLesson.id, null, 'reading', 'overview')} aria-label="OSEY Academy 첫 번째 이야기 학습 내용 읽기" aria-describedby={firstLesson.videoOriginalLanguage ? "home-video-language" : undefined}><div className="feature-topline"><span>OSEY ACADEMY</span><span>입문 1 / 3</span></div><div className="feature-caption"><div><h2>{firstLesson.title}</h2><p>{firstLesson.subtitle}</p></div><span className="round-arrow"><ArrowUpRight size={25} aria-hidden="true" /></span></div><div className="feature-status"><LucianIcon name="book" size={14} animate="hover" /> 학습 요약 읽기 <span><span>EP.01 영상 공개</span>{firstLesson.videoOriginalLanguage && <> · <MediaLanguageLabel locale="ko" sourceLanguage={firstLesson.videoOriginalLanguage} kind="video" id="home-video-language" /></>}</span></div><OseyFeatureImage /></Link></div></section>
    <div className="quick-paths"><IntentLink href="/nodes"><Layers size={23} aria-hidden="true" /><div><strong>노드 알아보기</strong><span>2026.11.01 신규 가입 노드부터<br />ODYSSEY·BOT 컴퓨팅 혜택 각각 25% → 20%<br />연산 자원 관련 혜택 비율 · 현금 수익률 아님</span></div><ArrowUpRight size={20} aria-hidden="true" /></IntentLink><IntentLink href="/staking"><Compass size={23} aria-hidden="true" /><div><strong>스테이킹 이해하기</strong><span>ODS 활용과 기간별 조건</span></div><ArrowUpRight size={20} aria-hidden="true" /></IntentLink><IntentLink href="/support"><BookOpen size={23} aria-hidden="true" /><div><strong>궁금한 내용 찾기</strong><span>가이드와 자주 묻는 질문</span></div><ArrowUpRight size={20} aria-hidden="true" /></IntentLink></div>
    <section className={`section ecosystem-section ${ecosystemStyles.mobileLayout}`}><div className="section-heading"><div><p className="eyebrow">THE BIG PICTURE</p><h2>하나의 생태계<br />서로 다른 역할</h2></div><p>기반 기술과 프로젝트, AI 서비스 구상을<br />구분하면 오디세이가 더 쉬워집니다.</p></div><div className="ecosystem-flow">{[
      {logo:'botchain',width:150,height:54,step:'01',name:'BOT Chain',role:'블록체인 인프라',copy:'생태계를 연결하는 네트워크와 개발 기반.',tag:'공개 문서 기준'},
      {logo:'carypact',width:164,height:43,step:'02',name:'CaryPact',role:'선행 생태계 프로젝트',copy:'여러 곳의 컴퓨터 연산 자원을 연결하는 첫 대표 서비스.',tag:'공식 로드맵 기준'},
      {logo:'odyssey',width:160,height:40,step:'03',name:'ODYSSEY',role:'프로젝트·커뮤니티 플랫폼',copy:'사용자와 커뮤니티, AI 서비스를 잇는 사업 구상.',tag:'발표자료상 구상'},
    ].map(item=><div className="ecosystem-item" key={item.name}><div className="ecosystem-number">{item.step}<ArrowRight size={20} aria-hidden="true" /></div><div className="ecosystem-logo"><Image src={`/brand/${item.logo}.png`} alt={item.name} width={item.width} height={item.height} /></div><h3>{item.role}</h3><p>{item.copy}</p><span className={`quiet-label ${ecosystemStyles.provenance}`}>{item.tag}</span></div>)}</div><div className="ecosystem-footnote"><span>ODYSSEY 내 OneAI는 발표자료에 제시된 AI 서비스 구상입니다.</span><IntentLink className="text-link" href="/about">전체 구조 보기<ArrowUpRight size={17} aria-hidden="true" /></IntentLink></div></section>
    </div><section className="academy-band"><div className="container academy-band-inner"><div><p className="eyebrow">YOUR GUIDE OSEY</p><h2>복잡한 이야기는 쉽게<br />오세이와 함께 배우세요</h2><p>입문 3편으로 프로젝트·OneAI·참여 조건부터,<br />더 궁금하면 전체 8편을 읽어보세요.</p><ButtonLink href="/academy">OSEY Academy 둘러보기</ButtonLink></div><div className="academy-preview"><ContentLibrarySummary /><PublishedVideoList id="home-published-videos" className={styles.publishedVideos} /></div></div></section>
    <div className="container"><section className="section journey-section" aria-labelledby="home-next-title">
      <div className="section-heading"><div><p className="eyebrow">BEFORE YOU BEGIN</p><h2 id="home-next-title">다음으로 확인할 내용</h2></div></div>
      <ul className={`journey-grid ${styles.nextActions}`}>
        {[
          ['참여 조건 확인', '가입 준비와 노드·스테이킹 조건을 확인해요.', '/start#participation-checklist'],
          ['공식 사이트·자료 확인', '자료의 설명과 현재 서비스 적용 조건을 함께 확인하세요.', '/support#official-links'],
        ].map(([title, description, href]) => <li key={href}><Link href={href}><h3>{title}<ArrowUpRight size={18} aria-hidden="true" /></h3><p>{description}</p></Link></li>)}
      </ul>
    </section><section className="section reading-links"><div><p className="eyebrow">GOOD TO KNOW</p><h2>참여 전에 읽어보세요</h2><p>조건을 충분히 이해하는 것이 첫걸음입니다.</p></div><div><GuideLink id="wallet-check" /><GuideLink id="node-conditions" /><GuideLink id="rewards-and-withdrawals" /><IntentLink href="/guides" className="resource-link"><span>19개 가이드 전체 보기</span><ArrowUpRight size={18} aria-hidden="true" /></IntentLink></div></section><CommunityContact /></div>
  </div>;
}
