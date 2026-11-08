import { SiteHelpLibraryLink } from './site-help-library-link';
import Link from 'next/link';
import { NoScriptLanguages } from '@/i18n/language-switcher';
import { AnalyticsSettingsLink, UsagePrivacyNote } from '@/i18n/usage-privacy-note';
import Image from 'next/image';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import styles from './footer.module.css';
export function Footer() {
  return <footer className="site-footer"><div className="container">
    <div className="footer-top"><div><Link prefetch={false} className="brand" href="/"><Image className="brand-light" src="/brand/odyssey.png" width={148} height={37} alt="ODYSSEY" /><Image className="brand-dark" src="/brand/odyssey-white.png" width={148} height={37} alt="ODYSSEY" /></Link><p>프로젝트를 이해하고<br />커뮤니티와 함께하는 여정</p></div><div className="footer-links"><Link prefetch={false} href="/start">처음 시작하기<ArrowUpRight size={16} /></Link><Link prefetch={false} href="/academy">OSEY Academy<ArrowUpRight size={16} /></Link><Link prefetch={false} href="/guides">자료·가이드<ArrowUpRight size={16} /></Link><Link prefetch={false} href="/support">도움이 필요할 때<ArrowUpRight size={16} /></Link></div></div>
    <div className={styles.secondary}><Link prefetch={false} href="/dashboard">대시보드 미리보기 · DEMO<ArrowUpRight size={16} aria-hidden="true" /></Link><SiteHelpLibraryLink>사이트 이용 영상<ArrowUpRight size={16} aria-hidden="true" /></SiteHelpLibraryLink></div>
    <NoScriptLanguages locale="ko" /><div className={`footer-bottom ${styles.bottom}`}><span className={styles.copyright}>© 2026 OSEY Community <span className="footer-osey">Guided by OSEY</span></span>
      <details className={styles.disclosure}><summary>사이트 이용 안내<ChevronDown size={14} aria-hidden="true" /></summary><div className={styles.detailsContent}>
      <p>본 사이트는 ODYSSEY 관련 자료를 정리해 소개하며 프로젝트 운영사나 관련 회사를 대변하지 않습니다.</p>
      <p>소개된 사업 계획·수치·혜택은 제공 자료에 따른 참고 정보입니다. 실제 이행·지급·수익을 보장하지 않습니다.</p>
      <p>최신 이용 조건과 권리·의무는 해당 서비스의 공식 안내 및 계약을 확인하세요.</p>
      <p>프로젝트명·로고·원자료의 권리는 각 권리자에게 있습니다.</p>
      <UsagePrivacyNote locale="ko" />
      <AnalyticsSettingsLink locale="ko" />
      </div></details>
    </div>
  </div></footer>;
}
