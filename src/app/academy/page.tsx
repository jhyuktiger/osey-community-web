import type { Metadata } from 'next';
import Image from 'next/image';
import { AcademyLibrary } from '@/components/academy-library';
import { AcademyResume } from '@/components/academy-resume';
import { PendingAction } from '@/components/ui';
import styles from './page.module.css';
export const metadata: Metadata = { title: 'OSEY Academy', description: '오세이의 8편 학습 여정으로 ODYSSEY, OneAI, 노드와 스테이킹의 핵심 내용을 이해하세요.' };
export default function Academy() {
  return <div className={`container ${styles.page}`}><section className="academy-hero"><div><p className="eyebrow">OSEY / 오세이</p><h1>쉽게 이해하는<br />오디세이 이야기</h1><p className="lead">처음 만나는 프로젝트도 어렵지 않도록.<br />오세이가 안내하는 8편의 학습 여정을 만나보세요.</p><AcademyResume /><p className="academy-note">8편 구성안 기반 학습 요약 · 영상 공개 준비 중</p></div><div className="academy-brand-visual"><Image src="/brand/osey-brand.webp" alt="OSEY 최신 제공 브랜드 이미지" fill sizes="(max-width: 760px) 100vw, 510px" priority /><div><span>YOUR GUIDE TO ODYSSEY</span><span>OSEY ACADEMY</span></div></div></section><AcademyLibrary /><section className="academy-channel section"><div><p className="eyebrow">STAY CONNECTED</p><h2>웹에서 이해하고<br />영상으로 다시 만나요</h2><p>공개 영상은 YouTube 임베드로 연결합니다.<br />채널 주소 확인 후 시리즈와 채널 이동을 제공할 예정입니다.</p></div><PendingAction label="YouTube 채널 · 공개 준비 중" description="승인된 채널·영상 주소가 아직 제공되지 않았습니다." /></section></div>;
}
