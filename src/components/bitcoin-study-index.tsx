import Link from '@/i18n/document-link';
import { ArrowRight } from 'lucide-react';
import { bitcoinStudyGroups, bitcoinStudyGuides } from '@/data/bitcoin-study';
import { BitcoinTopicCompletion } from './bitcoin-progress';
import { ContentDisclosure } from './content-disclosure';
import styles from './bitcoin-study.module.css';

export function BitcoinStudyIndex() {
  return <section className={styles.index} id="bitcoin-topic-list" aria-labelledby="bitcoin-topics-title" tabIndex={-1}>
    <div className="section-heading"><div><h2 id="bitcoin-topics-title">주제별 더 배우기</h2><p>기초를 읽은 뒤 궁금한 주제로 이어가세요.</p></div></div>
    <BitcoinTopicCompletion />
    <nav className={styles.groups} aria-label="비트코인 해설 주제">{bitcoinStudyGroups.map(group => <a key={group.id} href={`#bitcoin-group-${group.id}`}>{group.title}</a>)}</nav>
    {bitcoinStudyGroups.map(group => <ContentDisclosure key={group.id} id={`bitcoin-group-${group.id}`} className={styles.group} title={group.title} headingId={`bitcoin-group-title-${group.id}`} headingLevel={3} count={bitcoinStudyGuides.filter(guide => guide.group === group.id).length}>
      <p className={styles.groupPurpose}>{group.purpose}</p>
      <ul>{bitcoinStudyGuides.filter(guide => guide.group === group.id).map(guide => <li key={guide.id}><Link href={`/academy/bitcoin/topics/${guide.slug}`}><span><strong>{guide.title}</strong><span>{guide.summary}</span></span><ArrowRight size={18} aria-hidden="true" /></Link></li>)}</ul>
    </ContentDisclosure>)}
  </section>;
}
