import type { Metadata } from 'next';
import { ArrowUpRight, FileText } from 'lucide-react';
import { FaqPanel } from '@/components/faq-panel';
import { ExternalResource, GuideLink, PageIntro } from '@/components/ui';
import '@/components/library.css';

export const metadata: Metadata = { title: '도움말과 문의 준비', description: 'ODYSSEY FAQ를 검색하고 가입, 노드, 스테이킹 질문에 필요한 안내와 원자료를 확인하세요.' };

export default function SupportPage() {
  return <div className="container"><PageIntro eyebrow="SUPPORT & RESOURCES" title="궁금한 내용부터 확인하세요" description="질문을 찾아보고 관련 가이드로 이어가세요. 확인이 더 필요하다면 문의 준비 문구를 정리할 수 있습니다." /><FaqPanel /><section className="section support-resources" aria-labelledby="resources-title"><p className="eyebrow">SOURCE DOCUMENTS</p><h2 id="resources-title">자료와 공개 링크</h2><div className="support-resource-grid"><div><h3>제공된 ODYSSEY 자료</h3><a className="resource-link" href="/sources/odyssey-v5.pdf" target="_blank" rel="noopener noreferrer"><FileText size={18} aria-hidden="true" /><span>사업 발표자료 V5 · 55쪽</span><ArrowUpRight size={18} aria-hidden="true" /><span className="sr-only">새 탭에서 열림</span></a><a className="resource-link" href="/sources/account-guide.pdf" target="_blank" rel="noopener noreferrer"><FileText size={18} aria-hidden="true" /><span>계정 등록·활성화 가이드 PDF</span><ArrowUpRight size={18} aria-hidden="true" /><span className="sr-only">새 탭에서 열림</span></a><GuideLink id="reading-sources" /><p className="support-source-status">발표자료와 계정 가이드는 제공된 원문입니다. 현재 서비스의 적용 조건은 이용 시점의 운영 안내와 함께 확인하세요.</p></div><div><h3>BOT Chain 공개 자료</h3><ExternalResource href="https://www.botchain.ai/en/">BOT Chain 소개와 로드맵</ExternalResource><ExternalResource href="https://dev-docs.botchain.ai/docs/intro/">BOT Chain 개발 문서</ExternalResource><ExternalResource href="https://www.botchain.ai/en/help-center/docs/security-help/official-links-and-anti-scam/">공식 주소 확인 안내</ExternalResource><p className="support-source-status">BOT Chain의 공식 게시 자료입니다. ODYSSEY의 개별 계정이나 상품 조건은 해당 서비스 안내를 기준으로 확인합니다.</p></div></div></section></div>;
}
