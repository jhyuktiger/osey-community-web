// Bookmark interaction inspired by Lucian UX/UI 012 (MIT): https://lucianlabs.dev/uxui-prompt/#012
'use client';

import { guides } from '@/data/content';
import { LucianIcon } from '@/i18n/lucian-icon';
import { useGuideBookmarks } from './use-guide-bookmarks';
import styles from './guide-bookmark.module.css';

type Props = { id: string; compact?: boolean; onToggle?: (nextSaved: boolean) => void };

export function GuideBookmark({ id, compact = false, onToggle }: Props) {
  const { savedIds, storageAvailable, toggleSaved } = useGuideBookmarks();
  const guide = guides.find(item => item.id === id);
  if (!guide) return null;
  const saved = savedIds.includes(id);

  return <span className={styles.control}>
    <button
      type="button"
      className={`${styles.button}${compact ? ` ${styles.compact}` : ''}`}
      data-guide-bookmark={id}
      aria-pressed={saved}
      aria-label={`${guide.title} · ${saved ? '저장됨, 저장 해제' : '나중에 읽기'}`}
      onClick={() => {
        // Let a saved-only list move focus before this control is removed.
        onToggle?.(!saved);
        toggleSaved(id);
      }}
    >
      <LucianIcon name="bookmark" size={17} state={saved ? 'on' : 'off'} />
      <span>{saved ? '저장됨' : '나중에 읽기'}</span>
    </button>
    {!compact && !storageAvailable && <span className={styles.note} role="status">저장소를 사용할 수 없어 이 탭에서만 유지됩니다.</span>}
  </span>;
}
