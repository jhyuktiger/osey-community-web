import { LatestAcademyVideoLink } from '@/components/latest-academy-video-link';
import { AcademyCountSummary } from '@/i18n/learning-count-labels';
import type { Metadata } from 'next';
import { indexingMetadata } from '@/lib/indexing-policy';
import { sharedOpenGraph } from '@/lib/site-metadata';
import { OseyPortraitImage } from '@/components/osey-feature-image';
import { AcademyLibrary } from '@/components/academy-library';
import { AcademyResume } from '@/components/academy-resume';
import { PublishedVideoList } from '@/components/published-video-list';
import { ExternalResource } from '@/components/ui';
import { lessons } from '@/data/academy';
import { getPublishedVideos } from '@/lib/academy-videos';
import { participation } from '@/data/content';
import styles from './page.module.css';
const title = '오디세이 프로젝트 영상·학습 가이드 | OSEY Academy';
const description = 'ODYSSEY·BOT Chain·CaryPact·OneAI를 알아보는 공개 영상 7편과 학습 가이드 8편. 한국어 영상과 6개 언어의 학습 요약을 OSEY Academy에서 만나보세요.';
export const metadata: Metadata = { ...indexingMetadata('/academy'), title, description, openGraph: { ...sharedOpenGraph, title, description } };
export default function Academy() {
  return <div className={`container ${styles.page}`}>
    <section className="academy-hero">
      <div>
        <p className="eyebrow">OSEY / 오세이</p>
        <h1>쉽게 이해하는<br />오디세이 이야기</h1>
        <p className="lead">처음 만나는 프로젝트도 어렵지 않도록.<br />오세이가 안내하는 8편의 학습 여정을 만나보세요.</p>
        <AcademyResume />
        <p className="academy-note"><AcademyCountSummary locale="ko" lessons={lessons.length} videos={getPublishedVideos(lessons).length} /></p>
        <LatestAcademyVideoLink />
      </div>
      <div className="academy-brand-visual"><OseyPortraitImage sizes="(max-width: 760px) 100vw, 510px" /></div>
    </section>
    <PublishedVideoList id="academy-published-videos" className={styles.publishedVideos} showLatest channelUrl={participation.youtubeChannelUrl} />
    <AcademyLibrary />
    <section className="academy-channel section">
      <div>
        <p className="eyebrow">STAY CONNECTED</p>
        <h2>웹에서 이해하고<br />영상으로 다시 만나요</h2>
        <p>OSEY YouTube 채널에서 공개 콘텐츠를 만나보세요.<br />EP.01부터 EP.06과 보충편 EP.05-1까지 프로젝트·노드·ODS 배분·스테이킹·추천과 VIP 보상·OneAI를 영상으로 만나보세요. 새 영상도 공개되면 연결합니다.</p>
      </div>
      <ExternalResource href={participation.youtubeChannelUrl} className="button secondary">OSEY YouTube 채널 열기</ExternalResource>
    </section>
  </div>;
}
