import type { Metadata } from 'next';
import { SupportHashFocus } from './support-hash-focus';
import styles from './support.module.css';
import { FaqPanel } from '@/components/faq-panel';
import { SiteHelpVideoLibrary } from '@/components/site-help-video-library';
import { ResourcePreviews } from '@/components/resource-previews';
import { ExternalResource, GuideLink } from '@/components/ui';
import { participation } from '@/data/content';
import '@/components/library.css';

export const metadata: Metadata = { title: '도움말과 이메일 문의', description: 'ODYSSEY FAQ를 검색하고 가입, 노드, 스테이킹 질문에 필요한 안내와 원자료를 확인하세요.' };

export default function SupportPage() {
  return <div className={`container ${styles.supportPage}`}><SupportHashFocus /><header className="page-intro"><p className="eyebrow">SUPPORT &amp; RESOURCES</p><h1>궁금한 내용부터 확인하세요</h1></header><nav className={styles.taskNav} aria-label="도움말 바로가기"><a href="#faq">질문 검색</a><a href="#inquiry">이메일 문의</a><a href="#site-help-videos">사이트 이용 영상</a><a href="#resources-title">원문·공개 링크</a></nav><FaqPanel /><SiteHelpVideoLibrary locale="ko" /><section className="section support-resources" aria-labelledby="resources-title"><p className="eyebrow">SOURCE DOCUMENTS</p><h2 id="resources-title" tabIndex={-1} className={styles.destination}>자료와 공개 링크</h2><div className="support-resource-grid"><div><h3>제공된 ODYSSEY 자료</h3><ResourcePreviews /><GuideLink id="reading-sources" /><p className="support-source-status">본사 백문백답은 2026년 10월 기준 자료입니다. 발표자료·계정 가이드와 함께 제공된 원문을 확인하고, 적용 시점과 이후 변경 공고를 함께 살펴보세요.</p></div><div><h3 id="official-links" tabIndex={-1} className={styles.officialLinks}>ODYSSEY 공식 사이트</h3><ExternalResource href={participation.officialSiteUrl}>ODYSSEY 공식 홈페이지</ExternalResource><a href="/support#inquiry" className="resource-link">이 사이트 운영 문의 안내</a><p className="support-source-status">ODYSSEY 운영사가 제공하는 별도 사이트입니다. 현재 가입 방식과 상품 조건은 해당 사이트의 안내를 확인하세요. 이 사이트의 이메일은 안내·콘텐츠 문의 창구이며 계정·결제·출금 처리는 해당 서비스의 공식 문의 창구를 확인하세요.</p><h3>BOT Chain 공개 자료</h3><ExternalResource href="https://www.botchain.ai/en/">BOT Chain 소개와 로드맵</ExternalResource><ExternalResource href="https://dev-docs.botchain.ai/docs/intro/">BOT Chain 개발 문서</ExternalResource><ExternalResource href="https://www.botchain.ai/en/help-center/docs/security-help/official-links-and-anti-scam/">공식 주소 확인 안내</ExternalResource><p className="support-source-status">BOT Chain의 공식 게시 자료입니다. ODYSSEY의 개별 계정이나 상품 조건은 해당 서비스 안내를 기준으로 확인합니다.</p></div></div></section></div>;
}
