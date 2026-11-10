'use client';

import { useEffect, useState } from 'react';
import Link from '@/i18n/document-link';
import { ArrowRight, BookOpen, Check, CheckCircle2 } from 'lucide-react';
import { bitcoinLessons } from '@/data/bitcoin-academy';
import { selectBitcoinResume } from '@/lib/bitcoin-progress';
import { useBitcoinProgress } from './bitcoin-use-progress';
import styles from './bitcoin-progress.module.css';

const firstTopicChoices = [
  { slug: 'custody-and-backups', question: '지갑을 잃어버리면 어떻게 복구하나요?' },
  { slug: 'myths-and-limits', question: '비트코인에 관한 주장은 어떻게 확인하나요?' },
  { slug: 'bitcoin-origins', question: '비트코인은 왜 등장했나요?' },
];

function StorageNote({ available }: { available: boolean }) {
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
  if (!ready) return <noscript><p className={styles.note}>읽음 체크는 JavaScript를 켜면 사용할 수 있습니다. 학습 내용과 자료는 계속 읽을 수 있습니다.</p></noscript>;
  return <p className={styles.note} role="status">{available ? '학습 체크는 이 기기에만 저장됩니다.' : '저장 공간을 사용할 수 없어 이 탭에서만 체크가 유지됩니다.'}</p>;
}

export function BitcoinResume() {
  const progress = useBitcoinProgress();
  const nextId = selectBitcoinResume(progress);
  const next = bitcoinLessons.find(lesson => lesson.id === nextId);
  return <div className={styles.resume} data-bitcoin-resume>
    {next ? <Link href={`/academy/bitcoin/${next.slug}`} className="button">
      <span>{progress.lastVisitedId || progress.readIds.length ? '이어 읽기' : '읽기 시작'}</span><ArrowRight size={18} aria-hidden="true" />
    </Link> : <><p className={styles.complete}>8편을 모두 읽음으로 표시했어요.</p><div className={styles.completeActions}><Link href="/academy/bitcoin#bitcoin-topic-list" className="button">주제별 더 배우기<ArrowRight size={18} aria-hidden="true" /></Link><Link href="/academy/bitcoin/resources" className="text-link">더 알아볼 자료<ArrowRight size={17} aria-hidden="true" /></Link></div></>}
    {next && <p className={styles.resumeTitle}>{next.title}</p>}
    {next && <a href="#bitcoin-topic-list" className="text-link">궁금한 주제로 바로 가기<ArrowRight size={17} aria-hidden="true" /></a>}
  </div>;
}

export function BitcoinLessonList() {
  const progress = useBitcoinProgress();
  const resumeId = selectBitcoinResume(progress);
  return <>
    <div className={styles.summary} data-bitcoin-progress>
      <p className={styles.count} aria-live="polite" aria-atomic="true"><strong>{progress.readIds.length}</strong> / {bitcoinLessons.length} <span>편 읽음</span></p>
      <StorageNote available={progress.storageAvailable} />
      <div className={styles.track} role="progressbar" aria-label="읽기 진행" aria-valuemin={0} aria-valuemax={bitcoinLessons.length} aria-valuenow={progress.readIds.length}><span style={{ transform: `scaleX(${progress.readIds.length / bitcoinLessons.length})` }} /></div>
    </div>
    <ol className={styles.list} data-bitcoin-lessons>{bitcoinLessons.map((lesson, index) => <li key={lesson.id} data-bitcoin-lesson={lesson.id}>
      <Link href={`/academy/bitcoin/${lesson.slug}`} className={styles.row} aria-labelledby={`${lesson.id}-title`} data-resume={progress.lastVisitedId && lesson.id === resumeId ? true : undefined}>
        <span className={styles.number} aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
        <div className={styles.copy}>
          <div className={styles.meta}><span>비트코인 기초</span>{progress.readIds.includes(lesson.id) && <span className={styles.badge}><Check size={13} aria-hidden="true" />읽음</span>}{progress.lastVisitedId && lesson.id === resumeId && <span className={styles.badge}><ArrowRight size={13} aria-hidden="true" />이어 읽을 글</span>}</div>
          <h3 id={`${lesson.id}-title`}>{lesson.title}</h3><p>{lesson.summary}</p>
        </div>
        <span className={styles.cue}><span>{lesson.minutes}<span>분</span></span><BookOpen size={17} aria-hidden="true" /><ArrowRight size={17} aria-hidden="true" /></span>
      </Link>
    </li>)}</ol>
  </>;
}

/** Keep completion in view when the final lesson opens the topic list. */
export function BitcoinTopicCompletion() {
  const progress = useBitcoinProgress();
  if (progress.readIds.length !== bitcoinLessons.length) return null;
  return <div className={styles.topicComplete} data-bitcoin-topic-complete>
    <p role="status"><CheckCircle2 size={19} aria-hidden="true" /><span>8편을 모두 읽음으로 표시했어요.</span></p>
    {!progress.storageAvailable && <StorageNote available={false} />}
    <nav className={styles.topicChoices} aria-labelledby="bitcoin-topic-choices-title" data-bitcoin-topic-choices>
      <h3 id="bitcoin-topic-choices-title">궁금한 질문부터 읽어보세요</h3>
      <ul role="list">
        {firstTopicChoices.map(({ slug, question }) => <li key={slug}>
          <Link href={`/academy/bitcoin/topics/${slug}`}>
            <span>{question}</span><ArrowRight size={16} aria-hidden="true" />
          </Link>
        </li>)}
      </ul>
    </nav>
  </div>;
}

export function BitcoinLessonVisit({ id }: { id: string }) {
  const { visit } = useBitcoinProgress();
  useEffect(() => { visit(id); }, [id, visit]);
  return null;
}

export function BitcoinReadToggle({ id }: { id: string }) {
  const { readIds, storageAvailable, toggleRead } = useBitcoinProgress();
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
  const read = readIds.some(readId => readId === id);
  return <div className={styles.readToggle} data-bitcoin-read>
    <button type="button" className={`button ${read ? 'completed' : 'secondary'}`} disabled={!ready} aria-pressed={read} onClick={() => toggleRead(id)}>
      {read ? <CheckCircle2 size={18} aria-hidden="true" /> : <Check size={18} aria-hidden="true" />}{read ? '읽음 표시 취소' : '읽음으로 표시'}
    </button>
    <StorageNote available={storageAvailable} />
  </div>;
}
