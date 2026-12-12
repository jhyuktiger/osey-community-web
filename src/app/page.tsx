import { lessons } from '@/data/academy';
import { getPublishedVideos } from '@/lib/academy-videos';
import { ContentDisclosure } from '@/components/content-disclosure';
import { SiteHelpLibraryLink } from '@/components/site-help-library-link';
import { guides } from '@/data/content';
import { GuideCatalogLinkLabel } from '@/i18n/guide-catalog-labels';
import { LatestAcademyVideoLink } from '@/components/latest-academy-video-link';
import { HomeContentPanel } from '@/i18n/home-content-panel';
import { DubaiSummitHomeLink } from '@/components/dubai-summit-recap';
import { HomeStockFiShortcut } from '@/components/home-stockfi-shortcut';
import { OseyGameHeroLink } from '@/i18n/osey-game-entry';
import { MoonlightHomeEntry } from '@/i18n/moonlight-home-entry';
import type { Metadata } from 'next';
import { indexingMetadata } from '@/lib/indexing-policy';
import Link from '@/i18n/document-link';
import { IntentLink } from '@/components/intent-link';
import Image from 'next/image';
import { ArrowRight, ArrowUpRight, BookOpen, Layers, Compass } from 'lucide-react';
import { GuideLink } from '@/components/ui';
import { HomeSearch } from '@/components/home-search';
import { HomeAcademyFeature } from '@/components/home-academy-feature';
import { HomeBitcoinCourseChoice } from '@/components/home-bitcoin-course-choice';
import { HomeJourney } from '@/components/home-journey';
import { HomeLearningActions } from '@/components/home-learning-actions';
import { AcademyRecentVideoLink } from '@/components/academy-video-shortcuts';
import { PresenceStatus } from '@/components/presence-status';
import { ContentLibrarySummary } from '@/components/content-library-summary';
import { PublishedVideoList } from '@/components/published-video-list';
import { CommunityContact } from '@/components/community-contact';
import { SiteHelpVideo, SiteHelpVideoLauncher } from '@/components/site-help-video';
import styles from './page.module.css';
import ecosystemStyles from './home-ecosystem.module.css';
export const metadata: Metadata = indexingMetadata('/');
export default function Home() {
  const guideSummaries = guides.map(({ id, title, desc }) => ({ id, title, desc }));
  const guideTitles = guideSummaries.map(({ id, title }) => ({ id, title }));
  return <div className={`home-page ${styles.home}`}>
    <div className="container">
      <SiteHelpVideo kind="entry" locale="ko">
        <section className={`home-hero ${styles.heroGrid}`} aria-labelledby="home-title">
          <div className={`hero-copy ${styles.heroCopy}`}>
            <p className={styles.siteRole}>OSEY 커뮤니티 학습 안내</p>
            <h1 id="home-title">오디세이를 쉽게 알아보세요</h1>
            <p className="hero-lead">오디세이의 AI·교육·커뮤니티 사업 구상을 입문 3편으로 알아보세요.</p>
            <div className={styles.heroControls}>
              <HomeLearningActions locale="ko" guideTitles={guideTitles} />
            </div>
          </div>
          <div className={styles.featureColumn} data-home-academy>
            <PresenceStatus locale="ko" />
            <HomeAcademyFeature locale="ko" guideSummaries={guideSummaries} />
          </div>
          <div className={styles.tools} data-home-controls>
            <div className={styles.heroControls}>
              <div className={styles.helpDesktop} data-home-help="desktop">
                <SiteHelpVideoLauncher thumbnail />
                <SiteHelpLibraryLink className={styles.helpLibraryLink} data-home-help-library>전체 이용 영상 보기<ArrowUpRight size={16} aria-hidden="true" /></SiteHelpLibraryLink>
              </div>
              <HomeJourney locale="ko" />
              <div className={styles.helpMobile} data-home-help="mobile">
                <div className={styles.helpVideos} data-home-video-help>
                  <SiteHelpVideoLauncher thumbnail />
                  <SiteHelpLibraryLink className={styles.helpLibraryLink} data-home-help-library>전체 이용 영상 보기<ArrowUpRight size={16} aria-hidden="true" /></SiteHelpLibraryLink>
                </div>
              </div>
            </div>
            <HomeSearch />
            <HomeContentPanel locale="ko" reading={null} recentVideo={<AcademyRecentVideoLink home />}
              latestVideo={<LatestAcademyVideoLink home />} stockFi={<HomeStockFiShortcut home />}
              summit={<DubaiSummitHomeLink locale="ko" />} />
          </div>
    <aside className={styles.playArea} aria-labelledby="home-play-title" data-home-play><div className={styles.playHeading}><h2 id="home-play-title">잠깐 쉬어가기</h2><OseyGameHeroLink locale="ko" /></div><MoonlightHomeEntry locale="ko" /></aside></section></SiteHelpVideo>
    <div className="quick-paths"><IntentLink href="/nodes"><Layers size={23} aria-hidden="true" /><div><strong>노드 알아보기</strong><span>공지상 적용일 2026.11.08<br />ODYSSEY·BOT 컴퓨팅 혜택 각각 25% → 20%<br />연산 자원 관련 혜택 비율 · 현금 수익률 아님</span></div></IntentLink><IntentLink href="/staking"><Compass size={23} aria-hidden="true" /><div><strong>스테이킹 이해하기</strong><span>ODS 변경 안내 · 자유형, 360일, 540일, 720일</span></div></IntentLink><IntentLink href="/support"><BookOpen size={23} aria-hidden="true" /><div><strong>궁금한 내용 찾기</strong><span>가이드와 자주 묻는 질문</span></div></IntentLink></div>
    </div><section id="home-learning" tabIndex={-1} aria-labelledby="home-learning-title" className={`academy-band ${styles.learningBand}`}><div className="container academy-band-inner"><div><div className={styles.learningHeading}><h2 id="home-learning-title">학습 과정 선택</h2></div><nav className={styles.courseChoices} aria-label="학습 과정 선택" data-home-course-choices><Link href="/academy"><span><strong>ODYSSEY 이해</strong><span>입문 3편 · 전체 8편</span></span><ArrowRight size={20} aria-hidden="true" /></Link><HomeBitcoinCourseChoice /></nav></div><div className="academy-preview"><ContentLibrarySummary /><ContentDisclosure title="공개 영상" headingId="home-published-videos-title" count={getPublishedVideos(lessons).length}><PublishedVideoList id="home-published-videos" showHeading={false} className={styles.publishedVideos} /></ContentDisclosure></div></div></section>
    <div className="container"><ContentDisclosure id="home-more" title={<><span>프로젝트 소개</span> · <span>참여 전 확인 목록</span></>}>    <section className={`section ecosystem-section ${ecosystemStyles.mobileLayout}`}><div className="section-heading"><div><h2>하나의 생태계<br />서로 다른 역할</h2></div><p>기반 기술과 프로젝트, AI 서비스 구상을<br />구분하면 오디세이가 더 쉬워집니다.</p></div><div className="ecosystem-flow">{[
      {logo:'botchain',width:150,height:54,name:'BOT Chain',role:'블록체인 인프라',copy:'생태계를 연결하는 네트워크와 개발 기반.',tag:'공개 문서 기준'},
      {logo:'carypact',width:164,height:43,name:'CaryPact',role:'선행 생태계 프로젝트',copy:'여러 곳의 컴퓨터 연산 자원을 연결하는 첫 대표 서비스.',tag:'공식 로드맵 기준'},
      {logo:'odyssey',width:160,height:40,name:'ODYSSEY',role:'프로젝트·커뮤니티 플랫폼',copy:'사용자와 커뮤니티, AI 서비스를 잇는 사업 구상.',tag:'발표자료상 구상'},
    ].map(item=><div className="ecosystem-item" key={item.name}><div className="ecosystem-number" aria-hidden="true"><ArrowRight size={20} /></div><div className="ecosystem-logo"><Image src={`/brand/${item.logo}.png`} alt={item.name} width={item.width} height={item.height} /></div><h3>{item.role}</h3><p>{item.copy}</p><span className={`quiet-label ${ecosystemStyles.provenance}`}>{item.tag}</span></div>)}</div><div className="ecosystem-footnote"><span>ODYSSEY 내 OneAI는 발표자료에 제시된 AI 서비스 구상입니다.</span><IntentLink className="text-link" href="/about">전체 구조 보기<ArrowUpRight size={17} aria-hidden="true" /></IntentLink></div></section>
<section className="section journey-section" aria-labelledby="home-next-title">
      <div className="section-heading"><div><h2 id="home-next-title">다음으로 확인할 내용</h2></div></div>
      <ul className={`journey-grid ${styles.nextActions}`}>
        {[
          ['참여 조건 확인', '가입 준비와 노드·스테이킹 조건을 확인해요.', '/start#participation-checklist'],
          ['공식 사이트·자료 확인', '자료의 설명과 현재 서비스 적용 조건을 함께 확인하세요.', '/support#official-links'],
        ].map(([title, description, href]) => <li key={href}><Link href={href}><h3>{title}<ArrowUpRight size={18} aria-hidden="true" /></h3><p>{description}</p></Link></li>)}
      </ul>
    </section><section className="section reading-links"><div><h2>참여 전에 읽어보세요</h2><p>참여 조건을 충분히 읽고 이해한 뒤 판단하세요.</p></div><div><GuideLink id="wallet-check" /><GuideLink id="node-conditions" /><GuideLink id="rewards-and-withdrawals" /><IntentLink href="/guides" className="resource-link"><span><GuideCatalogLinkLabel locale="ko" count={guides.length} /></span><ArrowUpRight size={18} aria-hidden="true" /></IntentLink></div></section><CommunityContact /></ContentDisclosure></div>
  </div>;
}
