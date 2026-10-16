import type { Metadata } from 'next';
import { indexingMetadata } from '@/lib/indexing-policy';
import { GuideLibrary } from '@/components/guide-library';
import { PageIntro } from '@/components/ui';
import '@/components/library.css';

export const metadata: Metadata = { ...indexingMetadata('/guides'), title: '가이드 자료실', description: 'ODYSSEY의 프로젝트, 노드, OneAI, 스테이킹과 계정 이용 안내 19개를 검색하고 학습 단계별로 읽어보세요.' };

export default function GuidesPage() {
  return <div className="container"><PageIntro eyebrow="ODYSSEY LIBRARY" title="필요할 때 다시 찾는 가이드" description="처음에는 학습 순서대로, 익숙해지면 궁금한 주제로. 프로젝트 설명부터 참여 전 확인까지 한곳에 모았습니다." /><GuideLibrary /></div>;
}
