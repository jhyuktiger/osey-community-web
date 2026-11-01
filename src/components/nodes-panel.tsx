'use client';

import { Suspense, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { Check, ArrowDown, ArrowUp, ArrowUpRight, ArrowLeftRight } from 'lucide-react';
import { nodes } from '@/data/content';
import { nodeBenefitPolicy } from '@/data/node-policy';
import { formatDisplayName, secondaryDisplayName } from '@/i18n/quantity-labels';
import { QuantityLabel } from '@/i18n/quantity-label-components';
import styles from './node-value-notes.module.css';
import nodeStyles from '@/app/nodes/nodes.module.css';

type NodeTier = (typeof nodes)[number];
const defaults = ['explorer', 'warrior'];
const format = (value: number) => value.toLocaleString('ko-KR');
const rows: { label: string; note?: string; value: (node: NodeTier) => string | number; render?: (node: NodeTier) => ReactNode }[] = [
  { label: '자료상 가격', note: '원문 U 단위 · 환산 별도 확인', value: node => `${format(node.price)} U` },
  { label: '한정 발행 수량', note: '현재 잔량 아님', value: node => `${format(node.quantity)}개` },
  { label: 'Odyssey 기본 컴퓨팅 파워', value: () => '제공 표기' },
  { label: 'Odyssey 컴퓨팅 파워 인센티브', note: '컴퓨팅 혜택 · 현금 수익률 아님 · 20% 조정 시행 2026.11.08로 연기', value: () => `${nodeBenefitPolicy.oldRate} → ${nodeBenefitPolicy.newRate}` },
  { label: 'BOT 클라우드 컴퓨팅 파워 혜택', note: '컴퓨팅 혜택 · 현금 수익률 아님 · 20% 조정 시행 2026.11.08로 연기', value: () => `${nodeBenefitPolicy.oldRate} → ${nodeBenefitPolicy.newRate}` },
  { label: '거래 수수료 배당 가중치', note: '상대 가중치 · 현금 수익률 아님', value: node => `${node.feeWeight}%` },
  { label: 'Odyssey DAO 생태계 분배', note: '실제 분배 조건 확인 필요', value: node => node.dao ? '제공 표기' : '항목 미기재' },
  { label: 'OneAI 구독 제공 기간', value: node => node.months, render: node => <QuantityLabel locale="ko" kind="months" count={node.months} /> },
  { label: '자료상 주식 인센티브', note: '실제 부여 조건 확인 필요', value: node => `${node.stockIncentive}% 상당` },
];

function readSelected() {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('nodes')) return defaults;
  const requested = new Set((params.get('nodes') || '').split(','));
  return nodes.filter(node => requested.has(node.id)).map(node => node.id);
}

function NodesUrlRestore({ restore }: { restore: () => void }) {
  const query = useSearchParams().toString();
  useEffect(() => { restore(); }, [query, restore]);
  return null;
}

export function NodesPanel() {
  const [selected, setSelected] = useState<string[]>(defaults);
  const [differencesOnly, setDifferencesOnly] = useState(true);
  const [enhanced, setEnhanced] = useState(false);
  const comparisonTitle = useRef<HTMLHeadingElement>(null);
  const comparisonJump = useRef<HTMLAnchorElement>(null);
  const restore = useCallback(() => setSelected(readSelected()), []);

  useEffect(() => {
    restore();
    setEnhanced(true);
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [restore]);

  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 760px)');
    let lastFocused: Element | null = null;
    let firstFrame: number | undefined;
    let secondFrame: number | undefined;
    const cancelScroll = () => {
      if (firstFrame !== undefined) window.cancelAnimationFrame(firstFrame);
      if (secondFrame !== undefined) window.cancelAnimationFrame(secondFrame);
      firstFrame = undefined;
      secondFrame = undefined;
    };
    const rememberFocus = () => {
      const focused = document.activeElement;
      lastFocused = focused === comparisonJump.current ? focused : null;
    };
    const restoreVisibleFocus = (event: MediaQueryListEvent) => {
      cancelScroll();
      if (event.matches) return;
      // CSS can blur a disappearing control before the media query event arrives.
      const focused = document.activeElement === document.body ? lastFocused : document.activeElement;
      if (focused === comparisonJump.current) {
        comparisonTitle.current?.focus({ preventScroll: true });
        firstFrame = window.requestAnimationFrame(() => {
          firstFrame = undefined;
          secondFrame = window.requestAnimationFrame(() => {
            secondFrame = undefined;
            const title = comparisonTitle.current;
            if (title?.isConnected && !mobile.matches && document.activeElement === title) {
              title.scrollIntoView({ block: 'nearest', behavior: 'instant' });
            }
          });
        });
      }
    };
    document.addEventListener('focusin', rememberFocus);
    mobile.addEventListener('change', restoreVisibleFocus);
    return () => {
      cancelScroll();
      document.removeEventListener('focusin', rememberFocus);
      mobile.removeEventListener('change', restoreVisibleFocus);
    };
  }, []);

  function updateSelection(ids: string[]) {
    const ordered = nodes.filter(node => ids.includes(node.id)).map(node => node.id);
    setSelected(ordered);
    const url = new URL(window.location.href);
    url.searchParams.set('nodes', ordered.join(','));
    if (url.href !== window.location.href) {
      window.history.pushState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }

  const compared = nodes.filter(node => selected.includes(node.id));
  const comparisonRows = rows.map(row => ({ ...row, differs: new Set(compared.map(row.value)).size > 1 }));
  const differenceCount = comparisonRows.filter(row => row.differs).length;
  const commonCount = rows.length - differenceCount;
  const canCompareDifferences = compared.length > 1 && differenceCount > 0;
  const showDifferences = enhanced && canCompareDifferences && differencesOnly;

  return <>
    <Suspense fallback={null}><NodesUrlRestore restore={restore} /></Suspense>
    <section className="node-selection" aria-labelledby="node-selection-title">
      <div className="participation-section-head">
        <div><p className="eyebrow">네 가지 유형</p><h2 id="node-selection-title" tabIndex={-1}>어떤 노드를 비교할까요?</h2></div>
        <p>유형을 선택하면 아래 비교표가 바뀝니다.</p>
      </div>
      <div className="node-options">
        {nodes.map((node, index) => <label className={`node-choice${selected.includes(node.id) ? ' selected' : ''}`} key={node.id}>
          <input type="checkbox" className="participation-option-input" checked={selected.includes(node.id)} aria-label={`${formatDisplayName(node.ko, node.name)} 비교 선택`} onChange={event => updateSelection(event.target.checked ? [...selected, node.id] : selected.filter(id => id !== node.id))} />
          <span className="node-choice-top"><span className="node-number">0{index + 1}</span><span className="node-choice-check"><Check size={16} aria-hidden="true" /></span></span>
          <span className="node-choice-name">{node.ko}{secondaryDisplayName(node.ko, node.name) && <small>{node.name}</small>}</span>
          <span className="node-amount">{format(node.price)} <small>U</small></span>
          <span className={`node-amount-label ${styles.cardNote}`} data-node-note="price">원문 U 단위 · 환산 별도 확인</span>
          <span className="node-choice-detail"><span>OneAI 구독</span><strong><QuantityLabel locale="ko" kind="months" count={node.months} /></strong></span>
          <span className="node-issued">한정 발행 {format(node.quantity)}개</span>
          <span className={styles.cardNote} data-node-note="quantity">현재 잔량 아님</span>
        </label>)}
      </div>
      <a ref={comparisonJump} className="node-comparison-jump" href="#node-comparison-title" onClick={event => {
        event.preventDefault();
        comparisonTitle.current?.focus({ preventScroll: true });
        comparisonTitle.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
      }}>{compared.length ? `선택한 ${compared.length}종 비교 보기` : '비교표로 이동'}<ArrowDown size={16} aria-hidden="true" /></a>
      <p className="participation-unit-note">U는 원문의 표시 단위입니다. 실제 결제 자산과 환산 기준은 별도 확인이 필요하며, 한정 발행 수량은 현재 판매 잔량이 아닙니다.</p>
    </section>

    <section className={`node-comparison section${enhanced ? ' node-comparison-enhanced' : ''}${showDifferences ? ' node-comparison-differences' : ''}`} aria-labelledby="node-comparison-title">
      <div className="participation-section-head comparison-toolbar">
        <div><p className="eyebrow"><ArrowLeftRight size={17} aria-hidden="true" /> 선택 비교</p><h2 id="node-comparison-title" ref={comparisonTitle} tabIndex={-1} aria-live="polite">선택한 노드 {compared.length}종</h2></div>
        <div className="comparison-actions"><a className={`node-comparison-return ${nodeStyles.comparisonReturn}`} href="#node-selection-title"><ArrowUp size={16} aria-hidden="true" />비교할 노드 바꾸기</a><button type="button" onClick={() => updateSelection(nodes.map(node => node.id))}>전체 비교</button><button type="button" onClick={() => updateSelection([])}>선택 지우기</button></div>
      </div>
      {compared.length ? <>
        <div className="node-comparison-summary">
          <p role="status">{compared.length === 1 ? '1종 선택 · 전체 9항목을 확인하세요.' : showDifferences ? `차이 ${differenceCount}항목 · 같은 조건 ${commonCount}항목 생략` : `전체 9항목 · 같은 조건 ${commonCount}항목 포함`}</p>
          {canCompareDifferences && <button type="button" aria-controls="node-comparison-data" aria-expanded={!differencesOnly} onClick={() => setDifferencesOnly(!differencesOnly)}>{differencesOnly ? '전체 9항목 보기' : '차이만 보기'}</button>}
        </div>
        <p className="comparison-scroll-hint" id="node-comparison-scroll-help"><span className="node-comparison-desktop-hint">작은 화면에서는 표를 좌우로 움직여 확인하세요.</span><span className="node-comparison-mobile-hint">표가 화면을 넘으면 좌우·위아래로 움직여 확인하세요. 항목과 노드명은 고정됩니다.</span></p>
        <div className="node-comparison-scroll" role="region" tabIndex={0} aria-label="선택한 노드 혜택 비교표" aria-describedby="node-comparison-scroll-help">
          <table id="node-comparison-data" className="node-comparison-table" style={{ '--node-count': compared.length } as CSSProperties}>
            <caption>V5 발표자료 39쪽의 노드별 조건 · 두 컴퓨팅 혜택의 조정 시행은 2026.11.01에서 2026.11.08로 연기<span className="node-comparison-row-count">{showDifferences ? `차이가 있는 ${differenceCount}항목 표시. 전체 9항목 보기로 공통 조건도 확인할 수 있습니다.` : '전체 9항목 표시.'}</span></caption>
            <thead><tr><th scope="col">비교 항목</th>{compared.map(node => <th scope="col" key={node.id}>{node.ko}{secondaryDisplayName(node.ko, node.name) && <small>{node.name}</small>}</th>)}</tr></thead>
            <tbody>{comparisonRows.map(row => <tr key={row.label} className={row.differs ? undefined : 'node-comparison-common'}><th scope="row">{row.label}{row.note && <span className={styles.rowNote} data-node-note="condition">{row.note}</span>}</th>{compared.map(node => <td key={node.id}>{row.render ? row.render(node) : row.value(node)}</td>)}</tr>)}</tbody>
          </table>
        </div>
        {enhanced && <a className={styles.contextInquiry} href={`/support?inquiry=nodes-${compared.map(node => node.id).join('-')}#inquiry`} data-selection-inquiry="nodes">선택한 조건으로 문의하기<ArrowUpRight size={16} aria-hidden="true" /></a>}
      </> : <div className="node-comparison-empty"><h3>비교할 노드를 선택해 주세요.</h3><p>위의 유형을 선택하거나 전체 비교를 누르면 가격과 혜택을 함께 볼 수 있습니다.</p><button type="button" className="button secondary" onClick={() => updateSelection(defaults)}>탐험가·전사 비교하기</button></div>}
    </section>
  </>;
}
