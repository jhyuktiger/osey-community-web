import { projectOpening } from '../data/project-opening.ts';
import type { SiteLocale } from './locales.ts';

const copy = {
  ko: { title: 'ODYSSEY 공식 오픈 예정', date: (value: string) => `${value}경`, note: '예정 일정이며 변경될 수 있습니다.' },
  en: { title: 'Planned official ODYSSEY opening', date: (value: string) => `Around ${value}`, note: 'This is a planned date and may change.' },
  'zh-CN': { title: 'ODYSSEY 计划正式上线', date: (value: string) => `${value}左右`, note: '该时间为计划安排，可能调整。' },
  ja: { title: 'ODYSSEY 正式オープン予定', date: (value: string) => `${value}頃`, note: '予定は変更される場合があります。' },
  es: { title: 'Apertura oficial prevista de ODYSSEY', date: (value: string) => `Alrededor del ${value}`, note: 'La fecha prevista puede cambiar.' },
  id: { title: 'Rencana pembukaan resmi ODYSSEY', date: (value: string) => `Sekitar ${value}`, note: 'Jadwal ini masih berupa rencana dan dapat berubah.' },
  vi: { title: 'Dự kiến ODYSSEY ra mắt chính thức', date: (value: string) => `Khoảng ngày ${value}`, note: 'Lịch dự kiến có thể thay đổi.' },
} satisfies Record<SiteLocale, { title: string; date: (value: string) => string; note: string }>;

export function projectOpeningMessage(locale: SiteLocale) {
  const text = copy[locale];
  const monthDay = `${String(projectOpening.month).padStart(2, '0')}-${String(projectOpening.day).padStart(2, '0')}`;
  const date = new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric',
    ...(projectOpening.year ? { year: 'numeric' as const } : {}), timeZone: 'UTC',
  }).format(new Date(Date.UTC(projectOpening.year ?? 2000, projectOpening.month - 1, projectOpening.day)));
  return { title: text.title, date: text.date(date), note: text.note,
    dateTime: projectOpening.year ? `${projectOpening.year}-${monthDay}` : monthDay,
    status: projectOpening.status };
}

export function projectOpeningSearchText(locale: SiteLocale): string {
  const text = projectOpeningMessage(locale);
  return `${text.title} · ${text.date}. ${text.note}`;
}
