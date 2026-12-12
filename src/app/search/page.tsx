import type { Metadata } from 'next';
import { PageIntro } from '@/components/ui';
import { SearchClient } from './search-client';
import { SiteHelpVideo } from '@/components/site-help-video';
import styles from './search.module.css';

export const metadata: Metadata = { title: '통합 검색', description: 'ODYSSEY 페이지, 가이드, OSEY Academy와 FAQ를 한곳에서 검색하세요.' };

export default function SearchPage() {
  return <div className="container" data-voyage-index><div className={styles.content}>
    <PageIntro eyebrow="FIND YOUR NEXT STEP" title="궁금한 내용을 한곳에서" description="페이지, 가이드, Academy, 자주 묻는 질문을 함께 찾아보세요." />
    <noscript><p>검색은 JavaScript가 켜진 브라우저에서 사용할 수 있어요. 아래 주요 페이지에서 원하는 내용을 살펴보세요.</p></noscript>
    <SearchClient />
    <SiteHelpVideo kind="search-inquiry" locale="ko" />
  </div></div>;
}
