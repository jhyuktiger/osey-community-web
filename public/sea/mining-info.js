/** Short optional exhibits beside the matching physical installation. */
export const MINING_EXHIBITS=Object.freeze([
 {id:'work',step:1,label:'채굴 체험',title:'곡괭이는 계산 작업을 나타내요',summary:'작업 증명은 조건에 맞는 블록 해시를 찾는 계산 과정이에요.',detail:'실제 채굴기는 이 계산을 반복해요. 파크의 채굴 체험에서는 짧은 곡괭이 동작으로 보여 줘요. 8초는 체험 시간이며, 실제 블록 생성 시간과는 달라요.',source:'https://developer.bitcoin.org/devguide/block_chain.html#proof-of-work'},
 {id:'nodes',step:2,label:'네트워크 정원',title:'노드는 각자 규칙을 확인해요',summary:'채굴자가 보낸 블록을 각 노드가 따로 검사해요.',detail:'작업 증명과 거래가 규칙에 맞는지 직접 확인하고, 유효한 블록을 자신의 기록에 이어 붙여요. 정원을 따라 흐르는 빛은 블록이 여러 노드로 전달되는 과정을 나타내요.',source:'https://bitcoin.org/en/full-node#what-is-a-full-node'},
 {id:'chain',step:3,label:'블록 산책로',title:'새 블록은 앞의 기록과 이어져요',summary:'각 블록은 이전 블록의 해시를 담아 차례로 연결돼요.',detail:'산책로의 세 블록은 이 연결을 줄여 보여 줘요. 체험을 마치면 종이배 한 척에 담을 ‘채굴의 빛’을 얻어요. 실제 BTC나 금전 보상은 없어요.',source:'https://developer.bitcoin.org/devguide/block_chain.html#introduction'},
].map(Object.freeze));
export function miningExhibit(id){return MINING_EXHIBITS.find(item=>item.id===id)||MINING_EXHIBITS[0];}
