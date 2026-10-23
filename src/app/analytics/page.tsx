import type { Metadata } from 'next';
import { AnalyticsPage } from '@/i18n/analytics-page';

export const metadata: Metadata = { title: '분석 설정', robots: { index: false, follow: false } };

export default function AnalyticsSettings() { return <AnalyticsPage locale="ko" />; }
