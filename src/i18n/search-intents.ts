import { foldLatinSearchText } from './search-normalization.ts';
import { siteHelpEntryLabels } from './site-help-entry.ts';

/** Shared language recognition, deliberately outside the source translation compiler.
 * Only complete known questions expand results. Added qualifiers stay strict.
 */
export const searchTopicIds = {
  node: ['lesson-05', 'guide-node-basics', 'page-nodes', 'qa-node-benefit-comparison'],
  cost: ['guide-signup-guide', 'guide-oneai-overview', 'guide-node-basics', 'faq-6', 'faq-7', 'faq-9', 'qa-faq-03-01'],
  project: ['lesson-01', 'guide-project-overview', 'page-about', 'qa-project-structure'],
  oneai: ['lesson-02', 'guide-oneai-overview', 'page-about', 'qa-faq-04-02'],
  wallet: ['guide-wallet-check', 'guide-signup-guide', 'page-start'],
  staking: ['lesson-04', 'guide-staking-terms', 'page-staking', 'qa-faq-07-01'],
  dao: ['page-nodes', 'lesson-05', 'guide-node-conditions', 'qa-dao-distribution'],
  rights: ['page-nodes', 'lesson-05', 'guide-node-conditions', 'qa-node-benefit-comparison'],
  ods: ['lesson-03', 'guide-issuance-supply', 'guide-computing-power', 'qa-ods-supply-schedule'],
  withdrawal: ['guide-staking-howto', 'guide-rewards-and-withdrawals', 'qa-staking-principal-release', 'qa-reward-withdrawal'],
  nodePrice: ['qa-node-price-supply', 'guide-node-basics', 'page-nodes'],
  nodeBenefitStart: ['qa-node-benefit-start'],
  subscriptionPrice: ['qa-faq-04-03', 'guide-oneai-overview'],
  signup: ['guide-signup-guide', 'page-start', 'faq-8'],
  learningStart: ['page-start', 'lesson-01'],
  bitcoinFees: ['btc-transactions-and-fees'],
  nodeParticipation: ['guide-signup-guide', 'qa-faq-03-01', 'qa-faq-06-01', 'guide-node-basics'],
  stakingExit: ['qa-staking-principal-release', 'guide-staking-howto', 'guide-staking-terms'],
  activity: ['qa-faq-09-07', 'guide-node-conditions'],
  videos: ['page-academy'],
  siteHelp: ['page-site-help-videos'],
} as const;
export type SearchTopic = keyof typeof searchTopicIds;
// Legacy words remain searchable when their visible wording changes.
// Append only to search corpora, never titles, answers or preview sources.
// Other query tokens must still match the current document; no global synonym rewrite.
const legacySearchTokens: Readonly<Record<string, string>> = {
  'page-about': 'OSEY 오세이 안내자 가이드',
  'guide-signup-guide': '권익은',
  'guide-node-basics': '권익 권익을',
  'guide-node-purchase': '권익과 권익을',
  'guide-market-connection': '권익은 권익의',
  'guide-computing-power': '권익 권익은 권익의',
  'guide-reward-weights': '권익',
  'guide-node-conditions': '권익 권익과 권익의',
  'faq-9': '권익을',
  'faq-11': '권익이며',
  'qa-faq-04-07': '권익',
  'qa-faq-03-01': '권익은',
};
export function withLegacySearchKeywords(text: string, documentId: string): string {
  const tokens = legacySearchTokens[documentId];
  return tokens ? `${text} ${tokens}` : text;
}
const questions: Record<SearchTopic, readonly string[]> = {
  nodePrice: ['노드 얼마야', '노드 가격 얼마예요', '노드 가격은 얼마인가요', '노드 가격이 얼마예요', 'how much does a node cost', '节点多少钱', 'ノードはいくらですか', 'cuánto cuesta un nodo', 'berapa harga node', 'node giá bao nhiêu'],
  nodeBenefitStart: ['내 노드 혜택은 언제부터 받나요'],
  subscriptionPrice: ['월 구독료 얼마예요', '월 구독료는 얼마인가요', 'OneAI 구독료 얼마예요', 'how much is the monthly subscription', '每月订阅费是多少', '月額料金はいくらですか', 'cuánto cuesta la suscripción mensual', 'berapa biaya langganan bulanan', 'phí đăng ký hàng tháng là bao nhiêu'],
  signup: ['가입 방법', '어떻게 가입해요', '가입은 어디서 해요', '어디서 가입하나요', '어디서 가입해요', 'how do I sign up', 'where can I sign up', '怎么注册', '在哪里注册', '登録方法', 'どこで登録できますか', 'cómo me registro', 'dónde puedo registrarme', 'bagaimana cara mendaftar', 'di mana saya bisa mendaftar', 'làm sao để đăng ký', 'tôi có thể đăng ký ở đâu'],
  learningStart: ['뭘 먼저 보면 돼요', '무엇부터 보면 되나요', '어디서부터 보면 되나요', 'what should I read first', '应该先看什么', '最初に何を読めばいいですか', 'qué debo leer primero', 'apa yang harus saya baca terlebih dahulu', 'tôi nên đọc gì trước'],
  bitcoinFees: ['비트코인 수수료는 왜 달라요', 'why do bitcoin fees vary', '比特币手续费为什么不同', 'ビットコインの手数料はなぜ変わりますか', 'por qué cambian las comisiones de bitcoin', 'mengapa biaya transaksi bitcoin berubah', 'tại sao phí bitcoin thay đổi'],
  nodeParticipation: ['노드는 꼭 사야 하나요', 'do I have to buy a node', '必须购买节点吗', 'ノードを購入する必要がありますか', 'tengo que comprar un nodo', 'apakah saya harus membeli node', 'tôi có bắt buộc mua node không'],
  stakingExit: ['스테이킹 중간에 해지할 수 있나요', 'can I end staking early', '质押可以提前解除吗', 'ステーキングを途中で解約できますか', 'puedo cancelar el staking antes de tiempo', 'bisakah staking dihentikan sebelum waktunya', 'có thể kết thúc staking sớm không'],
  activity: ['교육 꼭 받아야 하나요', '교육을 꼭 받아야 하나요', '교육 참여는 필수인가요', 'is training required', '必须参加培训吗', '研修への参加は必須ですか', 'es obligatorio participar en la formación', 'apakah pelatihan wajib', 'có bắt buộc tham gia đào tạo không'],
  videos: ['영상만 보고 싶어요', '영상은 어디서 봐요', 'I just want to watch the videos', '只想看视频', '動画だけ見たいです', 'solo quiero ver los vídeos', 'saya hanya ingin menonton video', 'tôi chỉ muốn xem video'],
  siteHelp: Object.values(siteHelpEntryLabels).map(({ title }) => title),
  withdrawal: ['돈 언제 뺄 수 있어요', '돈 언제 뺄 수 있나요', '돈은 언제 찾을 수 있나요', '원금 언제 찾아요', '출금은 언제 되나요', 'when can I withdraw', 'when can I withdraw my money', 'when can I get my principal back', '什么时候可以提现', '本金什么时候可以取出', 'いつ出金できますか', '元本はいつ引き出せますか', 'cuándo puedo retirar', 'cuándo puedo retirar mi dinero', 'kapan saya bisa menarik dana', 'kapan pokok bisa ditarik', 'khi nào có thể rút tiền', 'khi nào tôi có thể rút tiền gốc'],
  ods: ['ODS là gì', 'ODS có nghĩa là gì'],
  node: ['노드가 뭐야', '노드가 뭐예요', '노드가 뭔가요', '노드가 무엇인가요', '노드는 무엇인가요', '노드란 무엇인가요', '노드란', '노드 뜻', 'what is a node', "what's a node", 'what are nodes', 'node meaning', '节点是什么', '请问节点是什么', '什么是节点', 'ノードとは何ですか', 'ノードとは何でしょうか', 'ノードとは', 'qué es un nodo', 'qué significa nodo', 'qué son los nodos', 'apa itu node', 'apa yang dimaksud dengan node', 'apa itu simpul', 'node là gì', 'nút mạng là gì', 'node có nghĩa là gì'],
  cost: ['가입 비용', '가입비', '가입하려면 얼마', '가입 비용은 얼마인가요', '가입 비용은 얼마예요', '가입비가 얼마인가요', '가입하려면 얼마가 필요한가요', 'how much does it cost to join', 'how much to join', 'joining cost', '加入需要多少钱', '加入费用', '参加費用はいくらですか', '参加費用', 'cuánto cuesta unirse', 'cuánto cuesta participar', 'berapa biaya bergabung', 'biaya bergabung', 'chi phí tham gia', 'chi phí tham gia là bao nhiêu', 'tham gia tốn bao nhiêu', 'phí đăng ký là bao nhiêu'],
  project: ['뭐하는 곳', '여기는 뭐하는 곳인가요', '오디세이가 뭐야', '오디세이가 뭐예요', '오디세이가 뭔가요', '오디세이가 무엇인가요', '오디세이는 무엇인가요', '오디세이란 무엇인가요', 'ODYSSEY가 뭐야', 'ODYSSEY가 뭐예요', 'what is this site about', 'what is odyssey', "what's odyssey", '这个网站是做什么的', 'ODYSSEY是什么', '请问ODYSSEY是什么', '什么是ODYSSEY', 'このサイトは何ですか', 'ODYSSEYとは何ですか', 'ODYSSEYとは何でしょうか', 'de qué trata este sitio', 'qué es odyssey', 'qué es el proyecto odyssey', 'situs ini tentang apa', 'apa itu odyssey', 'apa yang dimaksud dengan odyssey', 'trang web này nói về điều gì', 'odyssey là gì', 'dự án odyssey là gì'],
  oneai: ['OneAI로 뭘 할 수 있어', 'OneAI로 뭘 할 수 있나요', 'OneAI는 뭐야', 'OneAI는 뭐예요', 'OneAI가 뭔가요', 'OneAI는 무엇인가요', 'what can OneAI do', 'what is OneAI', 'OneAI能做什么', 'OneAI是什么', 'OneAIで何ができますか', 'OneAIとは何ですか', 'qué puede hacer OneAI', 'qué es OneAI', 'apa yang bisa dilakukan OneAI', 'apa itu OneAI', 'oneai là gì', 'oneai làm được gì'],
  wallet: ['가입 준비', '가입하려면 무엇을 준비하나요', '지갑이 뭐야', '지갑이 뭐예요', '지갑이 뭔가요', 'what do I need to join', 'what is a wallet', '加入前需要准备什么', '钱包是什么', '参加前に何を準備しますか', 'ウォレットとは何ですか', 'qué necesito para unirme', 'qué es una billetera', 'apa yang perlu disiapkan untuk bergabung', 'apa itu dompet', 'cần chuẩn bị gì để tham gia', 'ví là gì', 'ví điện tử là gì'],
  staking: ['스테이킹이 뭐야', '스테이킹이 뭐예요', '스테이킹이 뭔가요', '스테이킹이란', 'what is staking', '质押是什么', '什么是质押', 'ステーキングとは何ですか', 'qué es staking', 'apa itu staking', 'staking là gì'],
  dao: ['DAO가 뭐야', 'DAO가 뭐예요', 'DAO가 뭔가요', 'DAO란', 'DAO 뜻', 'what is a DAO', 'DAO是什么', '什么是DAO', 'DAOとは何ですか', 'qué es una DAO', 'apa itu DAO', 'dao là gì'],
  rights: ['혜택과 권리가 뭐예요', '혜택과 권리는 뭔가요', '혜택과 권리 뜻', '노드 혜택이 뭐예요', '노드 혜택이 뭔가요', '노드 혜택 뜻', '권익이 뭐야', '권익이 뭐예요', '권익이 뭔가요', '권익 뜻', '권리가 뭐야', '권리가 뭐예요', '권리가 뭔가요', 'what are node rights', '节点权益是什么', 'ノードの権益とは何ですか', 'qué son los derechos de nodo', 'apa itu hak node', 'quyền lợi node là gì', 'quyền của node là gì'],
};
function completeQuestion(raw: string): string {
  return foldLatinSearchText(raw).replace(/[?？!！¿¡。.,，]/gu, '').trim().replace(/\s+/gu, ' ');
}
const completeIntents = new Map(Object.entries(questions).flatMap(([topic, values]) => values.map(value => [completeQuestion(value), topic as SearchTopic] as const)));
// Fully anchored forms accept particles and polite endings without dropping a
// qualifier, a second intent, a negation or a number from the original query.
const questionForms: readonly (readonly [SearchTopic, RegExp])[] = [
  ['learningStart', /^(?:처음(?:에는|에|은)?\s*)?(?:뭘|무엇을|(?:뭐|무엇)부터)\s*(?:먼저\s*)?(?:보면|읽으면)\s*(?:되나요|될까요|돼요)$/u],
  ['bitcoinFees', /^(?:비트코인|bitcoin|btc)\s*(?:(?:거래|송금)\s*)?수수료(?:는|가|율은|율이)?\s*왜\s*(?:달라요|달라지나요|다른가요|다릅니까)$/u],
  ['nodeParticipation', /^노드(?:는|를|도)?\s*(?:꼭|반드시)\s*(?:사야|구매해야)\s*(?:하나요|해요|되나요|돼요|합니까)$/u],
  ['nodeParticipation', /^노드\s*구매(?:는|가)?\s*필수(?:인가요|예요|입니까)$/u],
  ['stakingExit', /^스테이킹(?:은|을|도)?\s*(?:중간에|도중에|만기 전에|기간 중에)\s*(?:해지|해제|종료)할\s*수\s*(?:있나요|있어요|있습니까)$/u],
  ['stakingExit', /^스테이킹(?:은|을)?\s*(?:중도|조기)\s*해지(?:가|는)?\s*(?:가능한가요|가능해요|할 수 있나요)$/u],
];
export function questionSearchTopic(query: string): SearchTopic | undefined {
  const question = completeQuestion(query.slice(0, 160));
  return completeIntents.get(question) ?? questionForms.find(([, form]) => form.test(question))?.[0];
}

/** Recovery suggestions never discard an explicit numeric or negative condition. */
export function relatedSearchTopics(query: string): SearchTopic[] {
  const text = foldLatinSearchText(query.slice(0, 160));
  if (/\p{N}/u.test(text) || /(?:아니|아닌|아님|않|없|말고|제외|不是|不|没有|ではない|じゃない|ない|なく|除外)|\b(?:not|no|without|except|non|sin|ni|tidak|bukan|tanpa|jangan|khong|chang|chua|ngoai tru)\b/u.test(text)) return [];
  const topics: SearchTopic[] = [];
  if (/(?:노드|节点|ノード)|\b(?:nodes?|nodos?|simpul|nut mang)\b/u.test(text)) topics.push('node');
  if (/(?:가입|구독|费用|費用)|\b(?:cost|join|subscription|costo|cuesta|biaya|bergabung|chi phi|tham gia|dang ky)\b/u.test(text)) topics.push('cost');
  if (/(?:one\s*ai|원에이아이)/u.test(text)) topics.push('oneai');
  if (/(?:스테이킹|质押|ステーキング)|\bstaking\b/u.test(text)) topics.push('staking');
  if (/(?:지갑|钱包|ウォレット)|\b(?:wallet|billetera|cartera|dompet|vi)\b/u.test(text)) topics.push('wallet');
  if (/\bdao\b/u.test(text)) topics.push('dao');
  if (/\bods\b/u.test(text)) topics.push('ods');
  if (/(?:노드\s*혜택|혜택과\s*권리|권익|권리|权益|権益)|\b(?:rights|derechos|hak|quyen loi|quyen)\b/u.test(text)) topics.push('rights');
  if (/(?:오디세이|오딧세이)|\bodyssey\b/u.test(text)) topics.push('project');
  if (topics.length === 1 && topics[0] === 'node' && /(?:구매|사야)/u.test(text) && /(?:꼭|반드시|필수|필요)/u.test(text)) return ['nodeParticipation'];
  if (topics.length === 1 && topics[0] === 'staking' && /(?:중간|도중|중도|조기|만기\s*전|해지|해제)/u.test(text)) return ['stakingExit'];
  if (!topics.length) {
    if (/(?:비트코인|比特币|ビットコイン)|\b(?:bitcoin|btc)\b/u.test(text) && /(?:수수료|手续费|手数料)|\b(?:fees?|commissions?|comisiones?|biaya|phi)\b/u.test(text)) return ['bitcoinFees'];
    if (/(?:처음(?:에는|에)?\s*(?:읽|볼|보|뭘|무엇)|(?:무엇|뭐)부터\s*(?:읽|보))/u.test(text)) return ['learningStart'];
  }
  return topics;
}
