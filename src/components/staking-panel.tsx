'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from '@/i18n/document-link';
import { ArrowUpRight, Check } from 'lucide-react';
import { SelectionHighlight } from './selection-highlight';
import { HeadquartersPdfCitation, PrivatePdfNote } from './private-pdf-note';
import styles from './staking-panel.module.css';

const periods = [
  { days: 0, label: '자유형', multiplier: '', description: '자유형의 기준 비율 M을 사용합니다. 해제와 출금 방식은 운영 조건을 확인하세요.' },
  { days: 360, label: '360일', multiplier: '2.5', description: '360일 기간형입니다. 적용 M과 만기 처리 방식은 공식 운영 안내에서 확인하세요.' },
  { days: 540, label: '540일', multiplier: '2.7', description: '540일 기간형입니다. 원금 해제와 중도 해지 조건은 공식 확인이 필요합니다.' },
  { days: 720, label: '720일', multiplier: '3', description: '720일 기간형입니다. 원금 해제와 중도 해지 조건은 공식 확인이 필요합니다.' },
];

function StakingUrlRestore({ restore }: { restore: () => void }) {
  const query = useSearchParams().toString();
  useEffect(() => { restore(); }, [query, restore]);
  return null;
}

export function StakingPanel() {
  const [periodParameter, setPeriodParameter] = useState<string | null>(null);
  const [enhanced, setEnhanced] = useState(false);
  const choices = useRef<HTMLFieldSetElement>(null);
  const restore = useCallback(() => setPeriodParameter(new URLSearchParams(window.location.search).get('period')), []);

  useEffect(() => {
    restore();
    setEnhanced(true);
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [restore]);

  function choosePeriod(value: number) {
    setPeriodParameter(String(value));
    const url = new URL(window.location.href);
    url.searchParams.set('period', String(value));
    if (url.href !== window.location.href) window.history.pushState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }

  const chosen = periods.find(period => String(period.days) === periodParameter) || periods[0];
  const retiredPeriod = periodParameter === '30' || periodParameter === '90' || periodParameter === '180';

  return <section className="staking-selection section" aria-labelledby="staking-selection-title">
    <Suspense fallback={null}><StakingUrlRestore restore={restore} /></Suspense>
    <div className="participation-section-head"><div><p className="eyebrow">기간별 기준</p><h2 id="staking-selection-title">기간을 고르면 배수를 확인할 수 있어요</h2></div></div>
    <p id="staking-m-definition" className={styles.definition}>M은 자유형에 적용하는 기준 비율입니다. 기간형은 M에 표기된 숫자를 곱합니다.</p>
    {retiredPeriod && <p className={styles.definition} data-staking-retired-period>이전 링크의 옵션은 신규 선택에서 제외됐습니다. 아래에서 현재 옵션을 비교할 수 있습니다.</p>}
    <fieldset ref={choices} className="staking-periods selection-group" aria-describedby="staking-m-definition staking-period-help">
      <legend className="sr-only">안내를 확인할 스테이킹 기간 선택</legend>
      <SelectionHighlight container={choices} value={chosen.days} selector=".staking-period.selected" />
      {periods.map(period => <label className={`staking-period${period.days === chosen.days ? ' selected' : ''}`} key={period.days}>
        <input className="participation-option-input" type="radio" name="staking-period" value={period.days} checked={period.days === chosen.days} onChange={() => choosePeriod(period.days)} />
        <span className="staking-period-label">{period.label}<Check size={16} aria-hidden="true" /></span><strong>{period.multiplier ? <>{period.multiplier}<small>M</small></> : 'M'}</strong>
      </label>)}
    </fieldset>
    <p id="staking-period-help" className="participation-unit-note">기간 선택은 자료의 조건을 확인하는 기능입니다. 예치 신청이나 예상 수익 계산을 진행하지 않습니다.</p>
    <div className={`staking-selected-detail ${styles.selectedDetail}`} aria-live="polite" aria-atomic="true">
      <div className="staking-selected-value"><span>선택한 기간 · {chosen.label}</span><strong>{chosen.multiplier ? <>{chosen.multiplier}<small>M</small></> : 'M'}</strong><p>자료상 기준 배수</p></div>
      <div className="staking-selected-copy"><h3>{chosen.label} 조건을 읽는 방법</h3><p>{chosen.description}</p><p>배수만으로 실제 지급 수량이나 현금 수익을 계산할 수 없습니다.</p></div>
    </div>
    {enhanced && <a className={styles.contextInquiry} href={`/support?inquiry=staking-${chosen.days}#inquiry`} data-selection-inquiry="staking">선택한 조건으로 문의하기<ArrowUpRight size={16} aria-hidden="true" /></a>}
    <div className={styles.conditions} data-staking-key-conditions aria-labelledby="staking-release-title">
      <h3 id="staking-release-title">해제·출금 조건 확인</h3>
      <dl>
        <div><dt>원금 해제</dt><dd>기간에 따라 원금이 언제 해제되고 출금 가능한지 공식 운영 안내에서 확인하세요.</dd></div>
        <div><dt>중도 해지</dt><dd>본사 Q&A의 360일 예시에서는 만기 전 전체 스테이킹을 끝낼 수 없다고 안내합니다.</dd></div>
      </dl>
      <p className={styles.conditionsNote}>2026년 10월 본사 Q&A의 360일 예시는 당시 조건을 설명합니다. 현재 예치 건의 해제·출금 조건은 공식 확인이 필요합니다.</p>
      <div className={styles.conditionsLinks}>
        <Link className="text-link" href="/guides/staking-howto">해제·출금 조건 자세히 읽기<ArrowUpRight size={16} aria-hidden="true" /></Link>
      </div>
      <div className={styles.conditionsSource}>
        <HeadquartersPdfCitation locale="ko" pages="12–13" />
        <PrivatePdfNote locale="ko" />
      </div>
    </div>
  </section>;
}
