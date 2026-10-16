import type { Metadata } from 'next';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { brandShareImage, sharedOpenGraph } from '@/lib/site-metadata';
import './globals.css';
import '@/components/mobile-readability.css';
export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || 'http://127.0.0.1:3000'),
  title: { default: 'ODYSSEY × OSEY | 함께 이해하는 커뮤니티', template: '%s | ODYSSEY × OSEY' },
  description: 'ODYSSEY 프로젝트 소개, OSEY 학습 시리즈, 노드와 스테이킹 안내를 한곳에서 확인하는 한국어 커뮤니티 플랫폼.',
  openGraph: sharedOpenGraph,
  twitter: { card: 'summary', images: [brandShareImage] },
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko" data-scroll-behavior="smooth" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: "try{const t=localStorage.getItem('odyssey-concept-theme');if(t==='dark')document.documentElement.dataset.theme='dark'}catch(e){}" }} /></head><body><a className="skip-link" href="#main-content">본문으로 바로가기</a><Header /><main id="main-content" tabIndex={-1}>{children}</main><Footer /></body></html>;
}
