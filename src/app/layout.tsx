import type { Metadata } from 'next';
import { Header } from '@/components/header';
import { GameReturnBridge } from '@/components/game-return-bridge';
import { DisclosureFragmentReveal } from '@/components/disclosure-fragment-reveal';
import { Footer } from '@/components/footer';
import { UsageTracker } from '@/i18n/usage-tracker';
import { Ga4Tracker } from '@/i18n/ga4-tracker';
import { ga4PrivacyBootstrap } from '@/i18n/ga4-config';
import { PresenceTracker } from '@/components/presence-status';
import { brandShareImage, sharedOpenGraph } from '@/lib/site-metadata';
import { languagePreferenceBootstrap } from '@/i18n/language-preference';
import { themePreferenceBootstrap } from '@/lib/theme-preference';
import './globals.css';
import '@/components/compact-layout.css';
import '@/components/mobile-readability.css';
import '@/components/content-typography.css';
import '@/i18n/locale-typography.css';
import '@/i18n/cjk-typography.css';
export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || 'http://127.0.0.1:3000'),
  title: { default: 'ODYSSEY × OSEY | 함께 이해하는 커뮤니티', template: '%s | ODYSSEY × OSEY' },
  description: 'ODYSSEY 발표자료와 공개 문서를 정리해 프로젝트 이해를 돕습니다. OSEY 학습 시리즈와 노드·스테이킹 안내를 확인하세요.',
  verification: {
    google: 'dc2unfQmvC8g11ahq6BH_K2CTcsBuqRFNSHVm5tfUUc',
    other: { 'naver-site-verification': 'd867e985c490b1b2f1e5ffb8a98f9cf314436f3d' },
  },
  openGraph: { ...sharedOpenGraph, description: 'ODYSSEY 관련 자료를 정리해 프로젝트 이해를 돕습니다. 프로젝트 운영사나 관련 회사를 대변하지 않습니다.' },
  twitter: { card: 'summary', images: [brandShareImage] },
  icons: {
    icon: [
      { url: '/favicon.ico?v=osey-v1', type: 'image/x-icon', sizes: '16x16 32x32 48x48' },
      { url: '/brand/osey-icon-32-v1.png', type: 'image/png', sizes: '32x32' },
      { url: '/brand/osey-icon-192-v1.png', type: 'image/png', sizes: '192x192' },
    ],
    apple: [{ url: '/apple-touch-icon.png?v=osey-v1', type: 'image/png', sizes: '180x180' }],
  },
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko" data-scroll-behavior="smooth" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: ga4PrivacyBootstrap() }} /><script dangerouslySetInnerHTML={{ __html: languagePreferenceBootstrap() }} /><script dangerouslySetInnerHTML={{ __html: themePreferenceBootstrap() }} /></head><body><a className="skip-link" href="#main-content">본문으로 바로가기</a><Header /><main id="main-content" tabIndex={-1}>{children}</main><Footer /><DisclosureFragmentReveal /><GameReturnBridge /><PresenceTracker /><UsageTracker /><Ga4Tracker /></body></html>;
}
