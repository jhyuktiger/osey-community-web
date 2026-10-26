import type { ReactNode } from 'react';
import type { AcademyResumeSelection } from '../lib/academy-resume';
import type { SiteLocale } from './locales';
import { getLearningPathContext } from './learning-path-context';
import { learningPathLabels } from './learning-path-labels';

const actions = {
  ko: { resume: '최근 학습 열기', next: '다음 이야기 읽기' },
  en: { resume: 'Open recent lesson', next: 'Read the next story' },
  'zh-CN': { resume: '打开最近学习', next: '阅读下一篇' },
  ja: { resume: '最近の学習を開く', next: '次の話を読む' },
  es: { resume: 'Última lección', next: 'Leer siguiente lección' },
  id: { resume: 'Pelajaran terakhir', next: 'Baca pelajaran berikutnya' },
  vi: { resume: 'Mở bài học gần đây', next: 'Đọc bài tiếp theo' },
} satisfies Record<SiteLocale, Record<'resume' | 'next', string>>;

/** Display only: the validated selected destination supplies the path position. */
export function AcademyResumeLabel({ locale, selection, children }: {
  locale: SiteLocale; selection: AcademyResumeSelection; children: ReactNode;
}) {
  if (selection.topic !== 'overview' || !selection.href || !selection.primaryId ||
    (selection.mode !== 'resume' && selection.mode !== 'next')) return children;
  const context = getLearningPathContext(selection.href, 'lesson', selection.primaryId, locale);
  if (context?.topic !== 'overview') return children;
  const position = `${learningPathLabels[locale].overview.path} · ${context.index + 1}/${context.total}`;
  return <span data-resume-context="overview" data-resume-step={context.index + 1} data-resume-total={context.total}>
    {`${actions[locale][selection.mode]} · ${position}`}
  </span>;
}
