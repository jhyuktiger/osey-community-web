import type { Metadata } from 'next';
import Link from '@/i18n/document-link';
import { ArrowUpRight } from 'lucide-react';
import { indexingMetadata } from '@/lib/indexing-policy';
import { GuideLibrary } from '@/components/guide-library';
import { PageIntro } from '@/components/ui';
import { sourceResources } from '@/data/resources';
import { guides } from '@/data/content';
import { guideCatalogDescription } from '@/i18n/guide-catalog-labels';
import { SourceResourceCount } from '@/i18n/quantity-label-components';
import styles from './guides.module.css';
import '@/components/library.css';

export const metadata: Metadata = { ...indexingMetadata('/guides'), title: '가이드 자료실', description: guideCatalogDescription('/guides', guides.length) };

export default function GuidesPage() {
  return <div className="container"><div className={styles.intro}><PageIntro eyebrow="ODYSSEY LIBRARY" title="가이드 자료실" description="학습 순서대로 시작하거나 궁금한 주제로 찾아보세요." /><Link href="/support#resources-title" className={styles.sourceShortcut}><SourceResourceCount locale="ko" count={sourceResources.length} /><ArrowUpRight size={17} aria-hidden="true" /></Link></div><GuideLibrary /></div>;
}
