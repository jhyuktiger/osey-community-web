import { ProjectReadingUpdate } from '@/components/project-reading-update';
import { ContentDisclosure } from '@/components/content-disclosure';
import { stockfiReadingUpdate } from '@/data/stockfi';
import { LatestAcademyVideoLink } from '@/components/latest-academy-video-link';
import { AcademyBrowse } from '@/i18n/academy-browse';
import type { Metadata } from 'next';
import { indexingMetadata } from '@/lib/indexing-policy';
import { sharedOpenGraph } from '@/lib/site-metadata';
import { OseyPortraitImage } from '@/components/osey-feature-image';
import { AcademyLibrary } from '@/components/academy-library';
import { SiteHelpVideo } from '@/components/site-help-video';
import { AcademyResume } from '@/components/academy-resume';
import { BitcoinCourseNav } from '@/components/bitcoin-course-nav';
import { PublishedVideoList } from '@/components/published-video-list';
import { OseyGameEntry } from '@/i18n/osey-game-entry';
import { ExternalResource } from '@/components/ui';
import { lessons } from '@/data/academy';
import { getPublishedVideos } from '@/lib/academy-videos';
import { participation } from '@/data/content';
import styles from './page.module.css';
const title = '오디세이 프로젝트 영상·학습 가이드 | OSEY Academy';
const description = 'ODYSSEY·BOT Chain·CaryPact·OneAI를 알아보는 공개 영상 9편과 학습 가이드 8편. 한국어 영상과 7개 언어의 학습 요약을 OSEY Academy에서 만나보세요.';
export const metadata: Metadata = { ...indexingMetadata('/academy'), title, description, openGraph: { ...sharedOpenGraph, title, description } };
export default function Academy() {
  return <div className={`container ${styles.page}`}>
    <BitcoinCourseNav active="odyssey" />
    <section className="academy-hero">
      <div>

        <h1>쉽게 이해하는<br />오디세이 이야기</h1>
        <div className="lead intro-paragraphs"><p>입문 3편으로 핵심부터 알아보세요.</p><p>더 궁금한 내용은 전체 8편에서 이어서 읽으세요.</p></div>
        <AcademyResume>
          <AcademyBrowse locale="ko" videos={getPublishedVideos(lessons).length} guides={lessons.length} />
          <LatestAcademyVideoLink />
        </AcademyResume>
      </div>
      <div className="academy-brand-visual"><OseyPortraitImage sizes="(max-width: 760px) 100vw, 510px" /></div>
    </section>
    <SiteHelpVideo kind="academy-learning" locale="ko" />
    <ProjectReadingUpdate update={stockfiReadingUpdate} compact />
    <AcademyLibrary />
    <ContentDisclosure title="공개 영상" headingId="academy-published-videos-title" count={getPublishedVideos(lessons).length} className={styles.publishedVideos}>
      <PublishedVideoList id="academy-published-videos" showHeading={false} showLatest channelUrl={participation.youtubeChannelUrl} />
    </ContentDisclosure>
    <OseyGameEntry locale="ko" />
    <section className="academy-channel section">
      <div>

        <h2>웹에서 이해하고<br />영상으로 다시 만나요</h2>
        <p>OSEY YouTube 채널에서 공개 콘텐츠를 만나보세요.<br />프로젝트 소개부터 노드·ODS·OneAI와 AI 사업 구상까지, 공개 영상 목록에서 궁금한 내용을 골라보세요.</p>
      </div>
      <ExternalResource href={participation.youtubeChannelUrl} className="button secondary">OSEY YouTube 채널 열기</ExternalResource>
    </section>
  </div>;
}
