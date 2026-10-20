import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { indexingMetadata } from '@/lib/indexing-policy';
import { GuideLibrary } from '@/components/guide-library';
import { PageIntro } from '@/components/ui';
import { sourceResources } from '@/data/resources';
import { SourceResourceCount } from '@/i18n/quantity-label-components';
import styles from './guides.module.css';
import '@/components/library.css';

export const metadata: Metadata = { ...indexingMetadata('/guides'), title: '가이드 자료실', description: 'ODYSSEY의 프로젝트, 노드, OneAI, 스테이킹과 계정 이용 안내 19개를 검색하고 학습 단계별로 읽어보세요.' };

export default function GuidesPage() {
  return <div className="container"><div className={styles.intro}><PageIntro eyebrow="ODYSSEY LIBRARY" title="가이드 자료실" description="학습 순서대로 시작하거나 궁금한 주제로 찾아보세요." /><Link href="/support#resources-title" className={styles.sourceShortcut}><SourceResourceCount locale="ko" count={sourceResources.length} /><ArrowUpRight size={17} aria-hidden="true" /></Link></div><GuideLibrary /></div>;
}
