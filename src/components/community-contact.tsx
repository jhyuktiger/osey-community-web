import Link from '@/i18n/document-link';
import { ArrowUpRight, Globe, Mail, Play } from 'lucide-react';
import { participation } from '@/data/content';
import { ExternalResource } from './ui';
import styles from './community-contact.module.css';

export function CommunityContact() {
  return <section className={styles.contact} aria-labelledby="home-contact-title">
    <div className={styles.heading}>
      <h2 id="home-contact-title">문의와 채널</h2>
      <p>안내·콘텐츠 문의부터 공개 영상과 공식 서비스까지</p>
    </div>
    <nav className={styles.channels} aria-label="문의와 공개 채널">
      <Link className={styles.channel} href="/support#inquiry">
        <span className={styles.body}><Mail size={20} aria-hidden="true" /><span className={styles.copy}><strong>이메일 문의</strong><span>문구 작성 후 이메일 앱에서 전송</span></span></span>
        <ArrowUpRight size={18} aria-hidden="true" />
      </Link>
      <ExternalResource className={styles.channel} href={participation.youtubeChannelUrl}>
        <span className={styles.body}><Play size={20} aria-hidden="true" /><span className={styles.copy}><strong>OSEY YouTube</strong><span>공개 영상과 채널 둘러보기</span></span></span>
      </ExternalResource>
      <ExternalResource className={styles.channel} href={participation.officialSiteUrl}>
        <span className={styles.body}><Globe size={20} aria-hidden="true" /><span className={styles.copy}><strong>ODYSSEY 공식 사이트</strong><span>계정·서비스의 공식 안내 확인</span></span></span>
      </ExternalResource>
    </nav>
  </section>;
}
