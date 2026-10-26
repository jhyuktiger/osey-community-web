import type { SiteLocale } from './locales';

const labels: Record<SiteLocale, { before: string; after: string }> = {
  ko: { before: '영상 ', after: ' 연결' },
  en: { before: 'Linked video ', after: '' },
  'zh-CN': { before: '关联视频 ', after: '' },
  ja: { before: '関連動画 ', after: '' },
  es: { before: 'Vídeo relacionado ', after: '' },
  id: { before: 'Video terkait ', after: '' },
  vi: { before: 'Video liên quan ', after: '' },
};

export function AcademyVideoConnection({ locale, episode, episodeLabels, id, className }: {
  locale: SiteLocale; episode: number; episodeLabels?: string[]; id: string; className?: string;
}) {
  const text = labels[locale];
  return <p id={id} className={className} data-academy-video-episode={episode} lang={locale}>
    {text.before}{(episodeLabels || [String(episode).padStart(2, '0')]).map(label => `EP.${label}`).join(' · ')}{text.after}
  </p>;
}
