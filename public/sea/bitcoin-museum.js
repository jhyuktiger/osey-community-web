import { BITCOIN_MUSEUM_CONTENT as content } from './bitcoin-museum-data.js';

const SECTIONS = ['network', 'blocks', 'history'];
const sectionOrDefault = value => SECTIONS.includes(value) ? value : 'network';
const validStep = value => Number.isInteger(value) && value >= 0 && value < 4;
const clampIndex = (value, length) => typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(length - 1, Math.trunc(value))) : 0;
let museumInstance = 0;

/** Persist only public reading position. Playback and media preferences are never restored. */
export function normalizeMuseumBookmark(value) {
  const source = value && typeof value === 'object' && !Array.isArray(value) && value.version === 1 ? value : {};
  return {
    version: 1, section: sectionOrDefault(source.section),
    step: clampIndex(source.step, content.stages.length),
    blockIndex: clampIndex(source.blockIndex, content.blocks.length),
    fieldIndex: clampIndex(source.fieldIndex, content.fields.length),
  };
}

export function museumSectionForExhibit(id) {
  return id === 'chain' || id === 'blocks' ? 'blocks' : id === 'history' ? 'history' : 'network';
}

// Owns the finite replay and its cancellation. The museum never owns a network or reward action.
export function createMuseumTour({ initialSection, initialStep, bookmark, reducedMotion = false, onChange = () => {}, onBookmarkChange = () => {} } = {}) {
  const initial = normalizeMuseumBookmark(bookmark);
  let blockIndex = initial.blockIndex, fieldIndex = initial.fieldIndex;
  let state = { section: initialSection === undefined ? initial.section : sectionOrDefault(initialSection), step: initialStep === undefined ? initial.step : validStep(initialStep) ? initialStep : 0, playing: false, reducedMotion: Boolean(reducedMotion) };
  let timer = null, generation = 0, disposed = false;
  const getState = () => ({ ...state });
  const getBookmark = () => ({ version: 1, section: state.section, step: state.step, blockIndex, fieldIndex });
  let lastBookmark = JSON.stringify(getBookmark());
  const publish = () => {
    if (disposed) return;
    onChange(getState());
    const next = getBookmark(), serialized = JSON.stringify(next);
    if (serialized !== lastBookmark) { lastBookmark = serialized; onBookmarkChange(next); }
  };
  const cancel = () => { generation++; if (timer !== null) clearTimeout(timer); timer = null; state.playing = false; };
  const schedule = token => {
    if (disposed || generation !== token || !state.playing || state.reducedMotion || state.section !== 'network') return;
    timer = setTimeout(() => {
      timer = null;
      if (disposed || generation !== token || !state.playing || state.reducedMotion || state.section !== 'network') return;
      if (state.step === 3) { cancel(); publish(); return; }
      state.step++; publish(); schedule(token);
    }, 2000);
  };
  return {
    getState, getBookmark,
    restoreBookmark(value, { section } = {}) {
      if (disposed) return false;
      const next = normalizeMuseumBookmark(value);
      cancel(); state.section = section === undefined ? next.section : sectionOrDefault(section); state.step = next.step;
      blockIndex = next.blockIndex; fieldIndex = next.fieldIndex; publish(); return true;
    },
    setSection(value) {
      if (disposed) return false;
      const next = sectionOrDefault(value);
      if (next === state.section) return false;
      cancel(); state.section = next; publish(); return true;
    },
    selectStep(value) {
      if (disposed || !validStep(value)) return false;
      cancel(); state.step = value; publish(); return true;
    },
    selectBlock(value) {
      if (disposed || !Number.isInteger(value) || value < 0 || value >= content.blocks.length || value === blockIndex) return false;
      blockIndex = value; publish(); return true;
    },
    selectField(value) {
      if (disposed || !Number.isInteger(value) || value < 0 || value >= content.fields.length || value === fieldIndex) return false;
      fieldIndex = value; publish(); return true;
    },
    play() {
      if (disposed || state.reducedMotion || state.section !== 'network' || state.playing) return false;
      cancel(); state.step = 0; state.playing = true; const token = generation; publish(); schedule(token); return true;
    },
    stop() { if (disposed || !state.playing) return false; cancel(); publish(); return true; },
    setReducedMotion(value) {
      if (disposed || state.reducedMotion === Boolean(value)) return false;
      state.reducedMotion = Boolean(value); if (state.reducedMotion) cancel(); publish(); return true;
    },
    dispose() { if (disposed) return; cancel(); disposed = true; },
  };
}

export function createBitcoinMuseum({ document, initialSection, initialStep, bookmark, reducedMotion = false, onSectionChange = () => {}, onBookmarkChange = () => {} } = {}) {
  if (!document?.createElement || !document?.createElementNS) throw new TypeError('A DOM document is required');
  const prefix = `bitcoin-museum-${++museumInstance}`;
  const make = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const svgNode = (tag, attributes = {}) => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
    return element;
  };
  const button = (text, action, value, className = '') => {
    const result = make('button', className, text); result.type = 'button'; result.dataset.museumAction = action;
    if (value !== undefined) result.dataset.museumValue = String(value);
    return result;
  };
  const externalIcon = () => {
    const svg = svgNode('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false' });
    svg.append(svgNode('path', { d: 'M6 3H3v10h10v-3M9 3h4v4M7 9l6-6', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    return svg;
  };
  const sourceLinks = (ids, label = content.ui.sourceHeading) => {
    const sources = make('div', 'museum-sources'), title = make('p', 'museum-source-title', label), links = make('div', 'museum-source-links');
    for (const id of ids) {
      const source = content.sources[id]; if (!source) continue;
      const link = make('a', 'museum-source-link', source.label);
      link.href = source.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
      link.setAttribute('aria-label', `${source.label} · ${content.ui.sourceOpen}`); link.append(externalIcon()); links.append(link);
    }
    sources.append(title, links); return sources;
  };
  const intro = (eyebrow, title, text) => {
    const header = make('header', 'museum-intro');
    header.append(make('p', 'museum-eyebrow', eyebrow), make('h3', 'museum-title', title), make('p', 'museum-intro-text', text));
    return header;
  };
  const element = make('div', 'bitcoin-museum'), tabs = make('div', 'museum-tabs'), panel = make('section', 'museum-panel');
  tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', content.ui.navigation);
  panel.setAttribute('role', 'tabpanel'); panel.id = `${prefix}-panel`; panel.tabIndex = 0;
  const tabButtons = SECTIONS.map(section => {
    const tab = button(content.ui.sections[section], 'section', section, 'museum-tab');
    tab.id = `${prefix}-${section}`; tab.setAttribute('role', 'tab'); tab.setAttribute('aria-controls', panel.id); tabs.append(tab); return tab;
  });
  element.append(tabs, panel);
  const initialBookmark = normalizeMuseumBookmark(bookmark);
  let disposed = false, shownSection = null, blockIndex = initialBookmark.blockIndex, fieldIndex = initialBookmark.fieldIndex, network = null, blockView = null;

  const createDiagram = () => {
    const svg = svgNode('svg', { viewBox: '0 0 360 220', 'aria-hidden': 'true', focusable: 'false', class: 'museum-network-svg' });
    const edges = [
      svgNode('path', { d: 'M38 48h19m-10-12 10 12-10 12M78 28v-9m-20 58-8 10m51-11 9 10' }),
      svgNode('path', { d: 'M111 48H245m-9-8 9 8-9 8' }),
      svgNode('path', { d: 'M282 82v49m-8-9 8 9 8-9' }),
      svgNode('path', { d: 'M246 166H112m9-8-9 8 9 8' }),
    ];
    edges.forEach(edge => { edge.setAttribute('class', 'museum-flow-edge'); svg.append(edge); });
    const groups = [], centers = [[78, 48], [282, 48], [282, 166], [78, 166]];
    centers.forEach(([x, y], index) => {
      const group = svgNode('g', { class: 'museum-flow-node', 'data-step': index, transform: `translate(${x} ${y})` });
      group.append(svgNode('circle', { r: 34, class: 'museum-flow-halo' }), svgNode('circle', { r: 28, class: 'museum-flow-disc' }));
      if (index === 0) {
        for (const [cx, cy] of [[-13, -8], [13, -8], [0, 13]]) group.append(svgNode('circle', { cx, cy, r: 5 }));
        group.append(svgNode('path', { d: 'M-8-8H8M-10-3-3 9M10-3 3 9' }));
      } else if (index === 1) {
        group.append(svgNode('rect', { x: -12, y: -16, width: 24, height: 32, rx: 4 }), svgNode('path', { d: 'M-6-7H6M-6 0H6M-6 7h7' }));
      } else if (index === 2) {
        group.append(svgNode('path', { d: 'M0-18 15-12v12c0 9-9 16-15 19C-6 16-15 9-15 0v-12ZM-8 0l6 6L9-6' }));
      } else {
        for (const x of [-19, -3, 13]) group.append(svgNode('rect', { x, y: -10, width: 11, height: 20, rx: 2 }));
        group.append(svgNode('path', { d: 'M-8 0h5M8 0h5' }));
      }
      const number = svgNode('text', { x: 0, y: 51, 'text-anchor': 'middle', class: 'museum-flow-number' }); number.textContent = `0${index + 1} · ${content.stages[index].label}`; group.append(number);
      groups.push(group); svg.append(group);
    });
    return { svg, edges, groups };
  };
  const renderNetwork = () => {
    panel.append(intro(content.ui.networkEyebrow, content.ui.networkTitle, content.ui.networkIntro));
    const figure = make('div', 'museum-network-figure'), diagram = createDiagram();
    const badge = make('span', 'museum-simulation-badge', content.ui.simulation); figure.append(badge, diagram.svg);
    const steps = make('div', 'museum-stage-picker'); steps.setAttribute('role', 'group'); steps.setAttribute('aria-label', content.ui.stagesLabel);
    const stepButtons = content.stages.map((stage, index) => {
      const pick = button('', 'stage', index, 'museum-stage-button'); pick.append(make('span', 'museum-stage-number', `0${index + 1}`), make('span', '', stage.label)); steps.append(pick); return pick;
    });
    const detail = make('div', 'museum-stage-detail'), detailTitle = make('h4', 'museum-stage-title'), detailText = make('p'), role = make('p', 'museum-role');
    detail.id = `${prefix}-stage-detail`; detail.setAttribute('aria-atomic', 'true'); stepButtons.forEach(pick => pick.setAttribute('aria-controls', detail.id));
    detail.append(detailTitle, detailText, role);
    const playback = make('div', 'museum-playback'), play = button(content.ui.replay, 'play', undefined, 'museum-replay');
    const motionNote = make('p', 'museum-motion-note', content.ui.reducedMotion); playback.append(play, motionNote);
    const note = make('p', 'museum-caption', content.ui.simulationNote), facts = make('div', 'museum-facts'); facts.setAttribute('aria-label', content.ui.factsLabel);
    for (const fact of content.facts) { const row = make('article', 'museum-fact'); row.append(make('h4', '', fact.title), make('p', '', fact.text)); facts.append(row); }
    figure.append(steps);
    panel.append(figure, detail, playback, note, facts, sourceLinks(['fullNode', 'mining', 'chain', 'coreParams', 'coreValidation']));
    network = { ...diagram, stepButtons, detail, detailTitle, detailText, role, play, motionNote };
  };
  const updateNetwork = state => {
    if (!network) return;
    const stage = content.stages[state.step];
    network.detail.setAttribute('aria-live', state.playing ? 'off' : 'polite');
    network.detailTitle.textContent = stage.title; network.detailText.textContent = stage.detail; network.role.textContent = stage.role;
    network.stepButtons.forEach((pick, index) => pick.setAttribute('aria-pressed', String(index === state.step)));
    network.groups.forEach((group, index) => { group.setAttribute('data-active', String(index === state.step)); group.setAttribute('data-playing', String(index === state.step && state.playing && !state.reducedMotion)); });
    network.edges.forEach((edge, index) => edge.setAttribute('data-active', String(index === state.step)));
    network.play.textContent = state.playing ? content.ui.stop : content.ui.replay;
    network.play.disabled = state.reducedMotion; network.play.setAttribute('aria-pressed', String(state.playing)); network.motionNote.hidden = !state.reducedMotion;
  };
  const updateBlock = () => {
    const block = content.blocks[blockIndex];
    blockView.pickers.forEach((pick, index) => pick.setAttribute('aria-pressed', String(index === blockIndex)));
    const detail = blockView.detail; detail.replaceChildren();
    const header = make('div', 'museum-block-heading'); header.append(make('span', 'museum-record-label', content.ui.historicRecord), make('h4', '', block.title), make('p', '', block.summary));
    const values = make('dl', 'museum-block-values');
    for (const [label, value, className] of [
      [content.ui.blockHeight, block.height.toLocaleString('en-US'), ''], [content.ui.blockTransactions, block.transactions.toLocaleString('en-US'), ''],
      [content.ui.blockTime, block.date, 'museum-value-wide'], [content.ui.blockSubsidy, block.subsidy, 'museum-value-wide'],
    ]) { const pair = make('div', className); pair.append(make('dt', '', label), make('dd', '', value)); values.append(pair); }
    const hash = make('div', 'museum-block-hash'); hash.append(make('p', 'museum-small-label', content.ui.blockHash), make('code', '', block.hash));
    detail.append(header, values, hash);
    if (block.note) detail.append(make('p', 'museum-block-exception', block.note));
    detail.append(sourceLinks(block.sources));
  };
  const updateField = () => {
    const field = content.fields[fieldIndex];
    blockView.fields.forEach((pick, index) => pick.setAttribute('aria-pressed', String(index === fieldIndex)));
    blockView.fieldTitle.textContent = field.label; blockView.fieldText.textContent = field.text;
  };
  const renderBlocks = () => {
    panel.append(intro(content.ui.blockEyebrow, content.ui.blockTitle, content.ui.blockIntro));
    const picker = make('div', 'museum-block-picker'); picker.setAttribute('role', 'group'); picker.setAttribute('aria-label', content.ui.blockPicker);
    const pickers = content.blocks.map((block, index) => { const pick = button(`#${block.height.toLocaleString('en-US')}`, 'block', index, 'museum-block-button'); picker.append(pick); return pick; });
    const detail = make('article', 'museum-block-record'), notes = make('div', 'museum-record-notes');
    notes.append(make('p', '', content.ui.blockCountNote), make('p', '', content.ui.blockTimeNote), make('p', '', content.ui.blockRewardNote));
    const anatomy = make('section', 'museum-anatomy'); anatomy.append(make('h4', '', content.ui.anatomyTitle), make('p', 'museum-anatomy-intro', content.ui.anatomyIntro));
    const chips = make('div', 'museum-header-fields'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', content.ui.anatomyLabel);
    const fields = content.fields.map((field, index) => { const chip = button('', 'field', index, 'museum-field-chip'); chip.append(make('span', '', field.label), make('small', '', field.english)); chips.append(chip); return chip; });
    const fieldDetail = make('div', 'museum-field-detail'), fieldTitle = make('h5'), fieldText = make('p'); fieldDetail.append(fieldTitle, fieldText);
    anatomy.append(chips, fieldDetail, make('p', 'museum-caption', content.ui.anatomyOutside), sourceLinks(['headers']));
    panel.append(picker, detail, notes, anatomy); blockView = { pickers, detail, fields, fieldTitle, fieldText }; updateBlock(); updateField();
  };
  const renderHistory = () => {
    panel.append(intro(content.ui.historyEyebrow, content.ui.historyTitle, content.ui.historyIntro));
    const timeline = make('div', 'museum-timeline');
    content.history.forEach((event, index) => {
      const article = make('article', 'museum-history-event'), date = make('time', 'museum-history-date', event.date); date.dateTime = event.date.replaceAll('.', '-');
      const body = make('div', 'museum-history-body'); body.append(make('span', 'museum-history-number', `0${index + 1}`), make('h4', '', event.title), make('p', '', event.text), sourceLinks(event.sources, content.ui.historySources));
      article.append(date, body); timeline.append(article);
    });
    panel.append(timeline);
  };
  const update = state => {
    if (disposed) return;
    element.dataset.section = state.section;
    element.dataset.playing = String(state.playing); element.dataset.reducedMotion = String(state.reducedMotion);
    tabButtons.forEach((tab, index) => { const selected = SECTIONS[index] === state.section; tab.setAttribute('aria-selected', String(selected)); tab.tabIndex = selected ? 0 : -1; });
    panel.setAttribute('aria-labelledby', `${prefix}-${state.section}`);
    if (shownSection !== state.section) {
      panel.replaceChildren(); network = null; blockView = null; shownSection = state.section;
      if (state.section === 'network') renderNetwork(); else if (state.section === 'blocks') renderBlocks(); else renderHistory();
    }
    updateNetwork(state);
  };
  let lastSection = initialSection === undefined ? initialBookmark.section : sectionOrDefault(initialSection);
  const tour = createMuseumTour({ initialSection, initialStep, bookmark: initialBookmark, reducedMotion, onBookmarkChange, onChange: state => {
    const reading = tour.getBookmark(), changedBlock = blockIndex !== reading.blockIndex, changedField = fieldIndex !== reading.fieldIndex;
    blockIndex = reading.blockIndex; fieldIndex = reading.fieldIndex;
    update(state);
    if (blockView) { if (changedBlock) updateBlock(); if (changedField) updateField(); }
    if (state.section !== lastSection) { lastSection = state.section; onSectionChange(state.section); }
  } });
  const onClick = event => {
    if (disposed) return;
    const target = event.target?.closest?.('[data-museum-action]'); if (!target || !element.contains(target) || target.disabled) return;
    const action = target.dataset.museumAction, value = target.dataset.museumValue;
    if (action === 'section') tour.setSection(value);
    else if (action === 'stage') { tour.selectStep(Number(value)); network?.detail.scrollIntoView({ block: 'nearest', behavior: tour.getState().reducedMotion ? 'auto' : 'smooth' }); }
    else if (action === 'play') { if (tour.getState().playing) tour.stop(); else tour.play(); }
    else if (action === 'block' && blockView && /^\d+$/.test(value || '')) tour.selectBlock(Number(value));
    else if (action === 'field' && blockView && /^\d+$/.test(value || '')) tour.selectField(Number(value));
  };
  const onKeyDown = event => {
    const index = tabButtons.indexOf(event.target); if (disposed || index < 0) return;
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % 3;
    else if (event.key === 'ArrowLeft') next = (index + 2) % 3;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = 2;
    else return;
    event.preventDefault(); tour.setSection(SECTIONS[next]); tabButtons[next].focus();
  };
  element.addEventListener('click', onClick); element.addEventListener('keydown', onKeyDown); update(tour.getState());
  return {
    element,
    getBookmark: tour.getBookmark,
    restoreBookmark(value, options) { return tour.restoreBookmark(value, options); },
    setReducedMotion(value) { tour.setReducedMotion(value); },
    dispose() {
      if (disposed) return; disposed = true; tour.dispose(); element.dataset.playing = 'false';
      element.removeEventListener('click', onClick); element.removeEventListener('keydown', onKeyDown);
      network?.groups.forEach(group => group.setAttribute('data-playing', 'false'));
    },
  };
}
