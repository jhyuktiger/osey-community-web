import type { SiteLocale } from './locales';
import { formatVideoDuration } from '../lib/academy-time';

const labels = {
  ko: { reading: (n: number) => `읽기 약 ${n}분`, video: '영상' },
  en: { reading: (n: number) => `~${n} min read`, video: 'Video' },
  'zh-CN': { reading: (n: number) => `约${n}分钟阅读`, video: '视频' },
  ja: { reading: (n: number) => `約${n}分で読む`, video: '動画' },
  es: { reading: (n: number) => `Lectura: ~${n} min`, video: 'Vídeo' },
  id: { reading: (n: number) => `Baca ±${n} mnt`, video: 'Video' },
  vi: { reading: (n: number) => `Đọc khoảng ${n} phút`, video: 'Video' },
} satisfies Record<SiteLocale, { reading: (minutes: number) => string; video: string }>;

export function AcademyReadingTime({ locale, minutes, id, className }: { locale: SiteLocale; minutes: number | null; id?: string; className?: string }) {
  if (minutes === null) return null;
  return <span id={id} className={className} data-academy-reading-minutes={minutes}>{labels[locale].reading(minutes)}</span>;
}

export function AcademyVideoDuration({ locale, seconds, className, plain = false }: { locale: SiteLocale; seconds?: number; className?: string; plain?: boolean }) {
  const time = formatVideoDuration(seconds);
  if (!time) return null;
  const label = `${labels[locale].video} ${time}`;
  return <time className={className} dateTime={`PT${seconds}S`} aria-label={label} data-video-duration-seconds={seconds}>{plain ? time : label}</time>;
}
