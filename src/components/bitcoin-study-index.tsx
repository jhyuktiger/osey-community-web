import Link from '@/i18n/document-link';
import { ArrowRight } from 'lucide-react';
import { bitcoinStudyGroups, bitcoinStudyGuides } from '@/data/bitcoin-study';
import { BitcoinArticleCount } from '@/i18n/bitcoin-course-labels';
import { BitcoinTopicCompletion } from './bitcoin-progress';
import styles from './bitcoin-study.module.css';

export function BitcoinStudyIndex() {
  return <section className={styles.index} id="bitcoin-topic-list" aria-labelledby="bitcoin-topics-title" tabIndex={-1}>
    <div className="section-heading"><div><h2 id="bitcoin-topics-title">주제별 더 배우기</h2><p>기초를 읽은 뒤 궁금한 주제로 이어가세요.</p></div></div>
    <BitcoinTopicCompletion />
    <nav className={styles.groups} aria-label="비트코인 해설 주제">{bitcoinStudyGroups.map(group => <a key={group.id} href={`#bitcoin-group-${group.id}`}>{group.title}</a>)}</nav>
    {bitcoinStudyGroups.map(group => <section key={group.id} id={`bitcoin-group-${group.id}`} className={styles.group} aria-labelledby={`bitcoin-group-title-${group.id}`} tabIndex={-1}>
      <div className={styles.groupHeading}><h3 id={`bitcoin-group-title-${group.id}`}>{group.title}</h3><BitcoinArticleCount locale="ko" kind="topics" count={bitcoinStudyGuides.filter(guide => guide.group === group.id).length} /></div>
      <p className={styles.groupPurpose}>{group.purpose}</p>
      <ul>{bitcoinStudyGuides.filter(guide => guide.group === group.id).map(guide => <li key={guide.id}><Link href={`/academy/bitcoin/topics/${guide.slug}`}><span><strong>{guide.title}</strong><span>{guide.summary}</span></span><ArrowRight size={18} aria-hidden="true" /></Link></li>)}</ul>
    </section>)}
  </section>;
}
