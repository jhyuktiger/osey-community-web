const categoryLabels = { places: '장소', play: '함께 놀기', settings: '나와 설정' };
const atmosphereLabels = { day: '낮', sunset: '노을', night: '밤' };

function action(id, label, description) {
  return { kind: 'action', id, action: id, label, ...(description ? { description } : {}) };
}
function destination(go, label, description) {
  return { kind: 'go', id: go === 'sled' ? 'sled-visit' : go, go, label, description };
}

/** Describe only the selected category; private records retain direct existing actions. */
export function getExploreMenuModel(category = 'places', options = {}) {
  const selected = Object.hasOwn(categoryLabels, category) ? category : 'places';
  const atmosphere = Object.hasOwn(atmosphereLabels, options.atmosphere) ? options.atmosphere : 'sunset';
  const inboxLabel = typeof options.inboxLabel === 'string' && options.inboxLabel.trim() ? options.inboxLabel : '도전 결과함';
  const direct = [action('fleet', '내 종이배·답장'), action('sled-inbox', inboxLabel)];
  if (options.visiting === true) direct.push(action('return-home-beach', '내 해변으로 돌아가기'));
  if (options.hasMiningGlow === true) direct.push(action('mining-dock', '채굴의 빛을 종이배에 담기'));

  let sections;
  if (selected === 'places') {
    sections = [{ id: 'places', label: '어디로 갈까요?', items: [
      destination('dock', '종이배 띄우기', '달빛선착장 · 바로 이동'),
      destination('bench', '앉아서 쉬기', '달빛해변 · 벤치'),
      destination('shore', '바다 바라보기', '달빛바다 · 바로 이동'),
      destination('mining', '비트코인 알아보기', '달빛파크 · 바로 이동'),
      action('evening', '저녁 바다', '해변 전망대'),
      action('map', '전체 지도', '해변의 장소 한눈에 보기'),
    ] }];
  } else if (selected === 'play') {
    sections = [{ id: 'play', label: '함께 놀고 만나기', items: [
      destination('sled', '모래언덕 썰매장', '썰매 출발 지점'),
      action('skipping', '물수제비', '달빛바다 · 바로 시작'),
      action('photo', '해변 사진관', '친구와 사진 남기기'),
      action('museum', options.museumResume === true ? '비트코인 박물관 · 이어 읽기' : '비트코인 박물관'),
      action('social', '친구와 인사 나누기'),
      action('verification', '친구와 블록 검증'),
      action('invite', '같은 해변으로 친구 초대'),
    ] }];
  } else {
    sections = [
      { id: 'personal', label: '나와 기록', items: [action('wardrobe', '내 꾸미기'), action('sled-records', '내 썰매 기록·친구 도전')] },
      { id: 'scenery', label: '풍경', items: Object.entries(atmosphereLabels).map(([mode, label]) => ({
        kind: 'atmosphere', id: mode, atmosphere: mode, label, pressed: mode === atmosphere,
      })) },
      { id: 'view', label: '둘러보기와 소리', items: [
        action('camera-menu', '시점 조절'), action('mining-overview', '달빛파크 전체 보기'), action('stargaze', '별 보기'),
        { ...action('sound', options.soundEnabled === true ? '소리 끄기' : '소리 켜기'), pressed: options.soundEnabled === true },
      ] },
      { id: 'settings', label: '설정과 도움', items: [
        action('quality', '화질과 성능'), action('recovery', '기록 백업·복구'), action('connection', '연결 상태 확인'), action('help', '이용 방법 보기'),
      ] },
    ];
  }
  for (const section of sections) {
    for (const item of section.items) if (item.kind === 'go') item.current = item.go === options.currentPlace;
  }
  return {
    category: selected,
    categories: Object.entries(categoryLabels).map(([id, label]) => ({ id, label, selected: id === selected })),
    direct,
    sections,
  };
}

/** Render inside the common sheet. The caller owns category state, focus and panel lifetime. */
export function renderExploreMenu({ body, category, onCategory, createAction, ...options }) {
  const document = body.ownerDocument;
  const model = getExploreMenuModel(category, options);
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const renderItem = item => {
    const className = 'sea-menu-item sea-explore-item'
      + (item.description ? ' sea-place-choice' : '')
      + (item.id === 'mining-dock' ? ' sea-menu-reward' : '');
    const node = item.kind === 'action' ? createAction(item.action, item.label, className) : element('button', className, item.label);
    node.type = 'button';
    if (item.kind === 'go') node.dataset.go = item.go;
    if (item.kind === 'go' && item.current) node.setAttribute('aria-current', 'location');
    if (item.kind === 'atmosphere') node.dataset.atmosphere = item.atmosphere;
    if (typeof item.pressed === 'boolean') node.setAttribute('aria-pressed', String(item.pressed));
    if (item.description) node.append(element('span', 'sea-place-description', item.description));
    return node;
  };

  const wrapper = element('div', 'sea-explore-menu');
  const direct = element('div', 'sea-explore-direct');
  direct.setAttribute('role', 'group');
  direct.setAttribute('aria-label', '내 기록과 해변');
  direct.append(...model.direct.map(renderItem));
  wrapper.append(direct);

  const categories = element('div', 'sea-explore-categories');
  categories.setAttribute('role', 'group');
  categories.setAttribute('aria-label', '메뉴 분류');
  for (const choice of model.categories) {
    const node = element('button', 'sea-explore-category', choice.label);
    node.type = 'button';
    node.id = 'sea-explore-category-' + choice.id;
    node.dataset.exploreCategory = choice.id;
    node.setAttribute('aria-pressed', String(choice.selected));
    node.addEventListener('click', () => onCategory(choice.id));
    categories.append(node);
  }
  wrapper.append(categories);

  for (const section of model.sections) {
    const group = element('section', 'sea-explore-section');
    const heading = element('h3', 'sea-menu-label', section.label);
    heading.id = 'sea-explore-section-' + section.id;
    group.setAttribute('aria-labelledby', heading.id);
    const grid = element('div', section.id === 'scenery' ? 'sea-menu-scenery sea-explore-items' : 'sea-menu-grid sea-explore-items');
    grid.append(...section.items.map(renderItem));
    group.append(heading, grid);
    wrapper.append(group);
  }
  body.replaceChildren(wrapper);
  return model;
}
