'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from '@/i18n/document-link';
import { ArrowUpRight, Check } from 'lucide-react';
import { SelectionHighlight } from './selection-highlight';
import { HeadquartersPdfCitation, PrivatePdfNote } from './private-pdf-note';
import styles from './staking-panel.module.css';

const periods = [
  { days: 0, label: '자유형', multiplier: '1.0', description: '자유형의 기준 비율 M을 사용합니다. 해제와 출금 방식은 운영 조건을 확인하세요.' },
  { days: 30, label: '30일', multiplier: '1.3', description: '자료에 제시된 30일 기간형입니다. 적용 기준과 예치 시작일·종료일을 함께 확인하세요.' },
  { days: 90, label: '90일', multiplier: '1.6', description: '자료에 제시된 90일 기간형입니다. 기간 중 해제 가능 여부와 만기 처리를 확인하세요.' },
  { days: 180, label: '180일', multiplier: '2.0', description: '자료에 제시된 180일 기간형입니다. 적용 자산과 자동 복리, 만기 조건을 확인하세요.' },
  { days: 360, label: '360일', multiplier: '2.5', description: '자료에 제시된 360일 기간형입니다. 장기 예치 조건과 VIP 실적 인정 기준은 별도로 확인하세요.' },
];

function readPeriod() {
  const value = new URLSearchParams(window.location.search).get('period');
  return periods.find(period => String(period.days) === value)?.days ?? 0;
}

function StakingUrlRestore({ restore }: { restore: () => void }) {
  const query = useSearchParams().toString();
  useEffect(() => { restore(); }, [query, restore]);
  return null;
}

export function StakingPanel() {
  const [days, setDays] = useState(0);
  const [enhanced, setEnhanced] = useState(false);
  const choices = useRef<HTMLFieldSetElement>(null);
  const restore = useCallback(() => setDays(readPeriod()), []);

  useEffect(() => {
    restore();
    setEnhanced(true);
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [restore]);

  function choosePeriod(value: number) {
    setDays(value);
    const url = new URL(window.location.href);
    url.searchParams.set('period', String(value));
    if (url.href !== window.location.href) window.history.pushState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }

  const chosen = periods.find(period => period.days === days) || periods[0];

  return <section className="staking-selection section" aria-labelledby="staking-selection-title">
    <Suspense fallback={null}><StakingUrlRestore restore={restore} /></Suspense>
    <div className="participation-section-head"><div><p className="eyebrow">기간별 기준</p><h2 id="staking-selection-title">기간을 고르면 배수를 확인할 수 있어요</h2></div></div>
    <p id="staking-m-definition" className={styles.definition}>M은 발표자료에서 조정 가능한 기준 비율입니다. 아래 숫자는 M에 적용하는 배수입니다.</p>
    <fieldset ref={choices} className="staking-periods selection-group" aria-describedby="staking-m-definition staking-period-help">
      <legend className="sr-only">안내를 확인할 스테이킹 기간 선택</legend>
      <SelectionHighlight container={choices} value={days} selector=".staking-period.selected" />
      {periods.map(period => <label className={`staking-period${period.days === days ? ' selected' : ''}`} key={period.days}>
        <input className="participation-option-input" type="radio" name="staking-period" value={period.days} checked={period.days === days} onChange={() => choosePeriod(period.days)} />
        <span className="staking-period-label">{period.label}<Check size={16} aria-hidden="true" /></span><strong>{period.multiplier}<small>M</small></strong>
      </label>)}
    </fieldset>
    <p id="staking-period-help" className="participation-unit-note">기간 선택은 자료의 조건을 확인하는 기능입니다. 예치 신청이나 예상 수익 계산을 진행하지 않습니다.</p>
    <div className={`staking-selected-detail ${styles.selectedDetail}`} aria-live="polite" aria-atomic="true">
      <div className="staking-selected-value"><span>선택한 기간 · {chosen.label}</span><strong>{chosen.multiplier}<small>M</small></strong><p>자료상 기준 배수</p></div>
      <div className="staking-selected-copy"><h3>{chosen.label} 조건을 읽는 방법</h3><p>{chosen.description}</p><p>배수는 당시 적용되는 M을 기준으로 합니다. 비율이 높게 표기되어 있어도 실제 지급 수량이나 현금 수익이 보장되는 것은 아닙니다.</p></div>
    </div>
    {enhanced && <a className={styles.contextInquiry} href={`/support?inquiry=staking-${chosen.days}#inquiry`} data-selection-inquiry="staking">선택한 조건으로 문의하기<ArrowUpRight size={16} aria-hidden="true" /></a>}
    <div className={styles.conditions} data-staking-key-conditions aria-labelledby="staking-release-title">
      <h3 id="staking-release-title">기간형 해제 조건</h3>
      <dl>
        <div><dt>원금 해제</dt><dd>자료는 기간형 원금이 선택한 기간에 걸쳐 나누어 해제되는 것으로 설명합니다.</dd></div>
        <div><dt>중도 해지</dt><dd>본사 Q&A의 360일 예시에서는 만기 전 전체 스테이킹을 끝낼 수 없다고 안내합니다.</dd></div>
      </dl>
      <p className={styles.conditionsNote}>제공된 2026년 10월 자료 기준입니다. 현재 적용 여부와 자유형 조건은 공식 확인이 필요합니다.</p>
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
