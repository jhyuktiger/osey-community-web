import type { ReactNode } from 'react';
import type { HomeAcademyContinuation } from '../lib/academy-resume';
import type { SiteLocale } from './locales';
import styles from './home-content-panel.module.css';

const copy = {
  ko: { updates: '새 콘텐츠', recent: '최근 본 영상', resume: '이어 읽기', next: '다음 읽을거리', complete: '학습 완료', nextStep: '다음으로', topics: { overview: '처음 알아보기', nodes: '노드', ods: 'ODS', staking: '스테이킹', rewards: '보상', oneai: 'OneAI' } },
  en: { updates: 'New content', recent: 'Recent video', resume: 'Continue reading', next: 'Read next', complete: 'Reading complete', nextStep: 'Next step', topics: { overview: 'Start with the basics', nodes: 'Nodes', ods: 'ODS', staking: 'Staking', rewards: 'Rewards', oneai: 'OneAI' } },
  'zh-CN': { updates: '最新内容', recent: '最近观看的视频', resume: '继续阅读', next: '下一篇阅读', complete: '阅读完成', nextStep: '下一步', topics: { overview: '从基础了解', nodes: '节点', ods: 'ODS', staking: '质押', rewards: '奖励', oneai: 'OneAI' } },
  ja: { updates: '新しいコンテンツ', recent: '最近見た動画', resume: '続きを読む', next: '次の読みもの', complete: '学習完了', nextStep: '次のステップ', topics: { overview: '基本から知る', nodes: 'ノード', ods: 'ODS', staking: 'ステーキング', rewards: '報酬', oneai: 'OneAI' } },
  es: { updates: 'Novedades', recent: 'Vídeo reciente', resume: 'Seguir leyendo', next: 'Siguiente lectura', complete: 'Lectura completada', nextStep: 'Siguiente paso', topics: { overview: 'Empieza por lo básico', nodes: 'Nodos', ods: 'ODS', staking: 'Staking', rewards: 'Recompensas', oneai: 'OneAI' } },
  id: { updates: 'Konten baru', recent: 'Video terakhir', resume: 'Lanjut membaca', next: 'Bacaan berikutnya', complete: 'Bacaan selesai', nextStep: 'Langkah berikutnya', topics: { overview: 'Mulai dari dasar', nodes: 'Node', ods: 'ODS', staking: 'Staking', rewards: 'Imbalan', oneai: 'OneAI' } },
  vi: { updates: 'Nội dung mới', recent: 'Video xem gần đây', resume: 'Đọc tiếp', next: 'Bài đọc tiếp theo', complete: 'Đã đọc xong', nextStep: 'Bước tiếp theo', topics: { overview: 'Bắt đầu từ cơ bản', nodes: 'Nút', ods: 'ODS', staking: 'Staking', rewards: 'Phần thưởng', oneai: 'OneAI' } },
} satisfies Record<SiteLocale, { updates: string; recent: string; resume: string; next: string; complete: string; nextStep: string; topics: Record<'overview' | 'nodes' | 'ods' | 'staking' | 'rewards' | 'oneai', string> }>;

export function HomeContentPanel({ locale, reading, recentVideo, latestVideo, stockFi, summit }: {
  locale: SiteLocale; reading: ReactNode; recentVideo: ReactNode; latestVideo: ReactNode; stockFi: ReactNode; summit?: ReactNode;
}) {
  return <div className={styles.panel} data-home-content-panel>
    <div className={styles.continuation} data-home-continuation>
      <div className={styles.reading}>{reading}</div>
      <div className={styles.recent}>{recentVideo}</div>
    </div>
    <div className={styles.updates} data-home-updates>
      <p className={styles.caption}>{copy[locale].updates}</p>
      <div className={styles.updateRows}><div>{latestVideo}</div><div>{stockFi}</div>{summit && <div>{summit}</div>}</div>
    </div>
  </div>;
}

export function HomeContinuationCopy({ locale, target, children }: { locale: SiteLocale; target: HomeAcademyContinuation; children: ReactNode }) {
  const text = copy[locale];
  const action = target.kind === 'library' ? text.complete : target.kind === 'checklist' ? text.nextStep : target.selection.mode === 'next' ? text.next : text.resume;
  return <span className={styles.resumeCopy}>
    <span className={styles.resumeAction} data-home-continue-action>{action}</span>
    <span className={styles.resumeTitle}>{children}</span>
    {target.path && <span className={styles.resumePosition} data-home-continue-position>{text.topics[target.path.topic]} · {target.path.index + 1}/{target.path.total}</span>}
  </span>;
}

export function HomeRecentVideoLabel({ locale }: { locale: SiteLocale }) { return copy[locale].recent; }
