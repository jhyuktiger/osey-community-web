'use client';

import { useEffect, useState } from 'react';
import { Check, ArrowLeftRight } from 'lucide-react';
import { nodes } from '@/data/content';

type NodeTier = (typeof nodes)[number];
const defaults = ['explorer', 'warrior'];
const format = (value: number) => value.toLocaleString('ko-KR');
const rows: { label: string; value: (node: NodeTier) => string }[] = [
  { label: '자료상 가격', value: node => `${format(node.price)} U` },
  { label: '한정 발행 수량', value: node => `${format(node.quantity)}개` },
  { label: 'Odyssey 기본 컴퓨팅 파워', value: () => '제공 표기' },
  { label: 'Odyssey 컴퓨팅 파워 인센티브', value: () => '25%' },
  { label: 'BOT 클라우드 컴퓨팅 파워 권익', value: () => '25%' },
  { label: '거래 수수료 배당 가중치', value: node => `${node.feeWeight}%` },
  { label: 'Odyssey DAO 생태계 분배', value: node => node.dao ? '제공 표기' : '항목 미기재' },
  { label: 'OneAI 구독 제공 기간', value: node => `${node.months}개월` },
  { label: '자료상 주식 인센티브', value: node => `${node.stockIncentive}% 상당` },
];

function readSelected() {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('nodes')) return defaults;
  const requested = new Set((params.get('nodes') || '').split(','));
  return nodes.filter(node => requested.has(node.id)).map(node => node.id);
}

export function NodesPanel() {
  const [selected, setSelected] = useState<string[]>(defaults);

  useEffect(() => {
    const restore = () => setSelected(readSelected());
    restore();
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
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

  return <>
    <section className="node-selection" aria-labelledby="node-selection-title">
      <div className="participation-section-head">
        <div><p className="eyebrow">네 가지 유형</p><h2 id="node-selection-title">어떤 노드를 비교할까요?</h2></div>
        <p>유형을 선택하면 아래 비교표가 바뀝니다.</p>
      </div>
      <div className="node-options">
        {nodes.map((node, index) => <label className={`node-choice${selected.includes(node.id) ? ' selected' : ''}`} key={node.id}>
          <input type="checkbox" className="participation-option-input" checked={selected.includes(node.id)} aria-label={`${node.ko} ${node.name} 비교 선택`} onChange={event => updateSelection(event.target.checked ? [...selected, node.id] : selected.filter(id => id !== node.id))} />
          <span className="node-choice-top"><span className="node-number">0{index + 1}</span><span className="node-choice-check"><Check size={16} aria-hidden="true" /></span></span>
          <span className="node-choice-name">{node.ko}<small>{node.name}</small></span>
          <span className="node-amount">{format(node.price)} <small>U</small></span>
          <span className="node-amount-label">발표자료 기준 가격</span>
          <span className="node-choice-detail"><span>OneAI 구독</span><strong>{node.months}개월</strong></span>
          <span className="node-issued">한정 발행 {format(node.quantity)}개</span>
        </label>)}
      </div>
      <p className="participation-unit-note">U는 원문의 표시 단위입니다. 실제 결제 자산과 환산 기준은 별도 확인이 필요하며, 한정 발행 수량은 현재 판매 잔량이 아닙니다.</p>
    </section>

    <section className="node-comparison section" aria-labelledby="node-comparison-title">
      <div className="participation-section-head comparison-toolbar">
        <div><p className="eyebrow"><ArrowLeftRight size={17} aria-hidden="true" /> 선택 비교</p><h2 id="node-comparison-title" aria-live="polite">선택한 노드 {compared.length}종</h2></div>
        <div className="comparison-actions"><button type="button" onClick={() => updateSelection(nodes.map(node => node.id))}>전체 비교</button><button type="button" onClick={() => updateSelection([])}>선택 지우기</button></div>
      </div>
      {compared.length ? <>
        <p className="comparison-scroll-hint">작은 화면에서는 표를 좌우로 움직여 확인하세요.</p>
        <div className="node-comparison-scroll" role="region" tabIndex={0} aria-label="선택한 노드 권익 비교표, 좌우 스크롤 가능">
          <table className="node-comparison-table">
            <caption>V5 발표자료 39쪽에 제시된 노드별 조건</caption>
            <thead><tr><th scope="col">비교 항목</th>{compared.map(node => <th scope="col" key={node.id}>{node.ko}<small>{node.name}</small></th>)}</tr></thead>
            <tbody>{rows.map(row => <tr key={row.label}><th scope="row">{row.label}</th>{compared.map(node => <td key={node.id}>{row.value(node)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </> : <div className="node-comparison-empty"><h3>비교할 노드를 선택해 주세요.</h3><p>위의 유형을 선택하거나 전체 비교를 누르면 가격과 권익을 함께 볼 수 있습니다.</p><button type="button" className="button secondary" onClick={() => updateSelection(defaults)}>탐험가·전사 비교하기</button></div>}
    </section>
  </>;
}
