import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';
import styles from './footer.module.css';
export function Footer() {
  return <footer className="site-footer"><div className="container"><div className="footer-top"><div><Link className="brand" href="/"><Image className="brand-light" src="/brand/odyssey.png" width={148} height={37} alt="ODYSSEY" /><Image className="brand-dark" src="/brand/odyssey-white.png" width={148} height={37} alt="ODYSSEY" /></Link><p>프로젝트를 이해하고,<br />커뮤니티와 함께하는 여정.</p></div><div className="footer-links"><Link href="/start">처음 시작하기<ArrowUpRight size={16} /></Link><Link href="/academy">OSEY Academy<ArrowUpRight size={16} /></Link><Link href="/guides">자료·가이드<ArrowUpRight size={16} /></Link><Link href="/support">도움이 필요할 때<ArrowUpRight size={16} /></Link></div></div><div className={styles.secondary}><Link href="/dashboard">대시보드 미리보기 · DEMO<ArrowUpRight size={16} aria-hidden="true" /></Link></div><div className="footer-bottom"><span>© 2026 ODYSSEY Community. <span className="footer-osey">Guided by OSEY.</span></span><p>커뮤니티 안내 MVP · 결제·지갑·스테이킹 실행 미연동<br />사업 구상과 수치는 발표자료 기준이며 실제 적용 조건은 공식 운영 안내를 확인하세요.</p></div></div></footer>;
}
