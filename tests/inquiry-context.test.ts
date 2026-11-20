import assert from 'node:assert/strict';
import { test } from 'node:test';
import { composeInquiryBody, inquiryContextFromSearch, inquiryContextHref, resolveInquiryContext } from '../src/lib/inquiry-context.ts';
import faqs from '../src/data/faqs.json' with { type: 'json' };
import guides from '../src/data/guides.json' with { type: 'json' };
import nodes from '../src/data/nodes.json' with { type: 'json' };
import { lessons } from '../src/data/academy.ts';

test('published video context uses the actual episode title and its stable learning page', () => {
  assert.deepEqual(resolveInquiryContext('video-01'), {
    id: 'video-01', title: '오디세이, 어떤 프로젝트인가요? | EP.01', topic: '프로젝트',
    sourceHref: '/academy/01', videoUrl: 'https://www.youtube.com/shorts/lgdE_U85d4I',
  });
  assert.deepEqual(resolveInquiryContext('video-05'), {
    id: 'video-05', title: '노드, 도대체 뭘 사는 걸까요? | EP.02', topic: '노드',
    sourceHref: '/academy/05', videoUrl: 'https://www.youtube.com/shorts/ZnJChR1Oc10',
  });
  for (const [id, title, topic, videoId] of [
    ['03', 'ODS는 어떻게 만들어지고 배분될까? | EP.03', '프로젝트', 'mBJbeowHO_I'],
    ['04', 'ODS 스테이킹, 어떻게 작동할까요? | EP.04', '스테이킹', '6fuUSlkWnpc'],
    ['06', '추천 보상과 VIP 보상은 어떻게 이루어질까요? | EP.05', '계정·도움', 'lq0XpqfWpg4'],
    ['02', 'OneAI, 어떤 서비스를 이용할 수 있을까요? | EP.06', '프로젝트', 'W0BkfjaXuj8'],
    ['07', '오디세이의 AI 사업은 어디까지 확장될까요? | EP.07', '프로젝트', 'j_dO-7a8OSY'],
    ['08', '오디세이가 바라보는 글로벌 비전 | EP.08', '프로젝트', 'XwOawZVuo9o'],
  ]) {
    assert.deepEqual(resolveInquiryContext(`video-${id}`), { id: `video-${id}`, title, topic, sourceHref: `/academy/${id}`, videoUrl: `https://www.youtube.com/shorts/${videoId}` });
  }
  assert.equal(inquiryContextHref('video-05'), '/support?inquiry=video-05#inquiry');
});

test('pending videos and nonliteral video identifiers fail closed', () => {
  for (const value of ['video-00', 'video-09', 'video-5', 'video-005', 'video-05\n', ' video-05', 'VIDEO-05', 'video-%30%35', '%76ideo-05', 'video-05?title=private', 'video-05#inquiry', 'https://evil.example/video-05']) {
    assert.equal(resolveInquiryContext(value), null, value);
    assert.equal(inquiryContextHref(value), '/support#inquiry', value);
  }
});

test('video context reuses publication validation for both the URL and actual episode metadata', () => {
  const pending = lessons[1];
  try {
    for (const overrides of [
      { youtubeUrl: 'https://evil.example/watch?v=lgdE_U85d4I', videoEpisode: 2 },
      { youtubeUrl: 'https://www.youtube.com/watch?v=lgdE_U85d4I', videoEpisode: undefined },
      { youtubeUrl: 'https://www.youtube.com/watch?v=lgdE_U85d4I', videoEpisode: 0 },
      { youtubeUrl: null, videoEpisode: 2 },
    ]) {
      lessons[1] = { ...pending, ...overrides };
      assert.equal(resolveInquiryContext('video-02'), null);
    }
    lessons[1] = { ...pending, videoTitle: undefined, youtubeUrl: 'https://www.youtube.com/watch?v=lgdE_U85d4I', videoEpisode: 3 };
    assert.deepEqual(resolveInquiryContext('video-02'), {
      id: 'video-02', title: 'OneAI, 어떤 서비스를 이용할 수 있을까요? | EP.03', topic: '프로젝트',
      sourceHref: '/academy/02', videoUrl: 'https://www.youtube.com/watch?v=lgdE_U85d4I',
    });
  } finally { lessons[1] = pending; }
});

test('FAQ context resolves its published title, actual inquiry category and canonical FAQ anchor', () => {
  assert.deepEqual(resolveInquiryContext('faq-20'), { id: 'faq-20', title: faqs[19].q, topic: '계정·도움', sourceHref: '/support#faq-20' });
  assert.equal(resolveInquiryContext('faq-6')?.topic, '가입·구독');
});

test('node and update guide contexts use trusted content and supported inquiry topics', () => {
  for (const [id, topic] of [['node-basics', '노드'], ['computing-power', '노드'], ['update-check', '계정·도움'], ['staking-terms', '스테이킹']] as const) {
    assert.deepEqual(resolveInquiryContext(`guide-${id}`), { id: `guide-${id}`, title: guides.find(guide => guide.id === id)!.title, topic, sourceHref: `/guides/${id}` });
  }
});

test('selected node handoff carries only catalog names in canonical comparison order', () => {
  for (let mask = 1; mask < 1 << nodes.length; mask++) {
    const selected = nodes.filter((_, index) => mask & 1 << index);
    const id = `nodes-${selected.map(node => node.id).join('-')}`;
    const context = {
      id, title: `노드 비교 · ${selected.map(node => node.ko).join(' · ')}`, topic: '노드',
      sourceHref: `/nodes?nodes=${selected.map(node => node.id).join(',')}#node-comparison-title`, selection: true,
    };
    assert.deepEqual(resolveInquiryContext(id), context);
    assert.equal(inquiryContextHref(id), `/support?inquiry=${id}#inquiry`);
    assert.equal(composeInquiryBody('직접 쓴 질문', '', context), `직접 쓴 질문\n\n선택한 조건: ${context.title}\nhttps://osey.app${context.sourceHref}`);
  }
});

test('staking handoff accepts current periods without private query data', () => {
  for (const [days, label] of [[0, '자유형'], [360, '360일'], [540, '540일'], [720, '720일']] as const) {
    const context = {
      id: `staking-${days}`, title: `스테이킹 기간 · ${label}`, topic: '스테이킹',
      sourceHref: `/staking?period=${days}#staking-selection-title`, selection: true,
    };
    assert.deepEqual(inquiryContextFromSearch(`?inquiry=staking-${days}&account=PRIVATE&title=PRIVATE&body=PRIVATE&from=https://evil.example`), context);
    assert.equal(inquiryContextHref(context.id), `/support?inquiry=staking-${days}#inquiry`);
    const message = composeInquiryBody('직접 쓴 질문', '상세 상황', context);
    assert.equal(message, `직접 쓴 질문\n\n상세 상황:\n상세 상황\n\n선택한 조건: ${context.title}\nhttps://osey.app${context.sourceHref}`);
    assert.ok(!message.includes('PRIVATE') && !message.includes('evil.example'));
  }
});

test('prior staking inquiry URLs preserve their context and mark the period as historical', () => {
  for (const [days, label] of [[30, '30일'], [90, '90일'], [180, '180일']] as const) {
    assert.deepEqual(resolveInquiryContext(`staking-${days}`), {
      id: `staking-${days}`, title: `기존 안내 기간 · ${label}`, topic: '스테이킹',
      sourceHref: `/staking?period=${days}#staking-selection-title`, selection: true,
    });
  }
});

test('selection contexts reject unknown, repeated, reordered, encoded and noncanonical identifiers', () => {
  for (const value of ['nodes-', 'nodes-explorer-unknown', 'nodes-explorer-explorer', 'nodes-warrior-explorer', 'nodes-captain-sage', 'nodes-Explorer', 'nodes-explorer,warrior', 'nodes-%65xplorer', 'nodes-explorer?nodes=captain', 'staking-00', 'staking-030', 'staking-1', 'staking-365', 'staking--30', 'staking-30.0', 'staking-90?period=360', 'staking-%39%30', 'staking-90\n']) {
    assert.equal(resolveInquiryContext(value), null, value);
    assert.equal(inquiryContextHref(value), '/support#inquiry', value);
  }
  for (const search of ['?inquiry=staking-90&inquiry=staking-30', '?inquiry=nodes-explorer&inquir%79=nodes-sage', '?inquir%79=staking-90', '?inquiry=nodes-explorer%2Dwarrior']) {
    assert.equal(inquiryContextFromSearch(search), null, search);
  }
});

test('context rejects unknown, noncanonical, encoded, external and oversized identifiers', () => {
  for (const value of [null, undefined, 20, {}, '', 'faq-0', 'faq-020', 'faq-21', 'guide-unknown', 'faq-20?email=private', 'faq-20#x', ' faq-20', 'faq-20\n', '%66aq-20', 'faq%2D20', 'guide-%6eode-basics', 'https://evil.example/faq-20', '//evil.example', 'guide-' + 'a'.repeat(10000)]) {
    assert.equal(resolveInquiryContext(value), null, String(value));
  }
});

test('handoff links contain only one valid identifier and the inquiry anchor', () => {
  assert.equal(inquiryContextHref('faq-20'), '/support?inquiry=faq-20#inquiry');
  assert.equal(inquiryContextHref('guide-node-basics'), '/support?inquiry=guide-node-basics#inquiry');
  assert.equal(inquiryContextHref('https://evil.example/?email=private'), '/support#inquiry');
});

test('prepared message includes selected trusted source without changing the authored body', () => {
  const body = '제가 작성한 질문\n다음 줄';
  const source = resolveInquiryContext('guide-node-basics');
  assert.equal(composeInquiryBody(body, '확인 중인 단계', source), `${body}\n\n상세 상황:\n확인 중인 단계\n\n참고 자료: ${source!.title}\nhttps://osey.app/guides/node-basics`);
  assert.equal(body, '제가 작성한 질문\n다음 줄');
});

test('removing reference omits its title and source while preserving user text and optional situation', () => {
  assert.equal(composeInquiryBody('질문', '', null), '질문');
  assert.equal(composeInquiryBody('질문', '  ', null), '질문');
  assert.equal(composeInquiryBody('질문', '상황', null), '질문\n\n상세 상황:\n상황');
});

 test('query input accepts only a single literal identifier and never carries unrelated query text', () => {
  assert.equal(inquiryContextFromSearch('?inquiry=faq-20&email=private@example.com')?.sourceHref, '/support#faq-20');
  for (const search of ['?inquiry=%66aq-20', '?inquiry=faq%2D20', '?inquiry=faq-20&inquiry=faq-1', '?inquir%79=faq-20', '?inquiry=faq-20&inquir%79=faq-1', '?inquiry=https%3A%2F%2Fevil.example', '?inquiry=faq-20%26email%3Dprivate']) {
    assert.equal(inquiryContextFromSearch(search), null, search);
  }
});

test('email references use the fixed public origin and omit all incoming search parameters', () => {
  const context = inquiryContextFromSearch('?inquiry=guide-update-check&email=private@example.com&from=https://evil.example');
  const message = composeInquiryBody('질문', '', context);
  assert.ok(message.includes('https://osey.app/guides/update-check'));
  assert.ok(!message.includes('private') && !message.includes('evil.example') && !message.includes('?'));
});

test('video query handoff transfers only trusted metadata alongside the authored message', () => {
  const context = inquiryContextFromSearch('?inquiry=video-05&title=PRIVATE_TITLE&email=private@example.com&from=https://evil.example');
  const body = '제가 쓴 질문 & 다음 줄\n원문 그대로';
  const situation = '확인한 화면';
  assert.equal(composeInquiryBody(body, situation, context), `${body}\n\n상세 상황:\n${situation}\n\n참고 영상: 노드, 도대체 뭘 사는 걸까요? | EP.02\n학습 페이지: https://osey.app/academy/05\nYouTube: https://www.youtube.com/shorts/ZnJChR1Oc10`);
  assert.equal(composeInquiryBody(body, situation, null), `${body}\n\n상세 상황:\n${situation}`);
  for (const search of ['?inquiry=video-%30%35', '?inquiry=%76ideo-05', '?inquiry=video-05&inquiry=video-01', '?inquiry=video-05&inquir%79=video-01', '?inquir%79=video-05', '?inquiry=video-05%26email%3Dprivate', '?inquiry=video-09']) {
    assert.equal(inquiryContextFromSearch(search), null, search);
  }
});

test('the real locale compiler resolves translated context and prefixes only trusted internal paths in every locale', async () => {
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const { tmpdir } = await import('node:os');
  const { translateSource, translateData } = await import('../scripts/localize-source.mjs');
  const directory = await fs.mkdtemp(path.join(tmpdir(), 'inquiry-locales-'));
  const dependencyFiles = ['src/lib/inquiry-context.ts', 'src/data/academy.ts', 'src/data/stockfi.ts', 'src/lib/academy-videos.ts', 'src/lib/safety.ts', 'src/data/faq-catalog.ts'];
  const sources = await Promise.all(dependencyFiles.map(async file => ({ file, source: await fs.readFile(file, 'utf8') })));
  try {
    for (const locale of ['en', 'zh-CN', 'ja', 'es', 'id', 'vi']) {
      const dictionary = JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'));
      const root = path.join(directory, locale);
      await fs.mkdir(path.join(root, 'data'), { recursive: true });
      await fs.mkdir(path.join(root, 'lib'));
      await fs.mkdir(path.join(root, 'i18n'));
      await fs.copyFile('src/i18n/learning-path-context.ts', path.join(root, 'i18n', 'learning-path-context.ts'));
      await fs.copyFile('src/i18n/dubai-summit.ts', path.join(root, 'i18n', 'dubai-summit.ts'));
      await fs.writeFile(path.join(root, 'data', 'guides.json'), JSON.stringify(translateData(guides, locale, dictionary)));
      await fs.writeFile(path.join(root, 'data', 'faqs.json'), JSON.stringify(translateData(faqs, locale, dictionary)));
      const headquarters = JSON.parse(await fs.readFile('src/data/headquarters-faqs.json', 'utf8'));
      await fs.writeFile(path.join(root, 'data', 'headquarters-faqs.json'), JSON.stringify(translateData(headquarters, locale, dictionary)));
      await fs.writeFile(path.join(root, 'data', 'nodes.json'), JSON.stringify(translateData(nodes, locale, dictionary)));
      for (const { file, source } of sources) {
        await fs.writeFile(path.join(root, file.slice(4)), translateSource(source, { locale, file, dictionary }));
      }
      const file = path.join(root, 'lib', 'inquiry-context.ts');
      const compiled = await import(pathToFileURL(file).href);
      const faq = compiled.resolveInquiryContext('faq-20');
      const node = compiled.resolveInquiryContext('guide-node-basics');
      assert.equal(faq.title, dictionary[faqs[19].q]);
      assert.equal(faq.topic, dictionary['계정·도움']);
      assert.equal(faq.sourceHref, `/${locale}/support#faq-20`);
      assert.equal(node.title, dictionary[guides.find(guide => guide.id === 'node-basics')!.title]);
      assert.equal(node.topic, dictionary['노드']);
      assert.equal(node.sourceHref, `/${locale}/guides/node-basics`);
      assert.equal(compiled.inquiryContextHref('guide-node-basics'), `/${locale}/support?inquiry=guide-node-basics#inquiry`);
      assert.ok(compiled.composeInquiryBody('Question', '', node).includes(`https://osey.app/${locale}/guides/node-basics`));
      const handoff = compiled.inquiryContextHref('guide-node-basics', `/${locale}/guides/node-basics?learning=nodes&private=excluded#section-2`);
      assert.equal(handoff, `/${locale}/support?inquiry=guide-node-basics&inquiry_learning=nodes&inquiry_anchor=section-2#inquiry`);
      const returned = compiled.inquiryContextFromSearch(new URL(handoff, 'https://osey.app').search);
      assert.equal(returned.returnHref, `/${locale}/guides/node-basics?learning=nodes#section-2`);
      assert.equal(returned.sourceHref, `/${locale}/guides/node-basics`);
      assert.ok(!compiled.composeInquiryBody('Question', '', returned).includes('learning='));
      assert.equal(compiled.inquiryContextHref('guide-node-basics', '/guides/node-basics?learning=nodes#section-2'), `/${locale}/support?inquiry=guide-node-basics#inquiry`, 'another locale cannot supply stale return context');
      assert.equal(compiled.inquirySearchHref(' unknown & query '), `/${locale}/support?inquiry_q=unknown+%26+query#inquiry`);
      const search = compiled.inquiryContextFromSearch('?inquiry_q=unknown+%26+query');
      assert.equal(search.sourceHref, `/${locale}/search?q=unknown+%26+query`);
      assert.equal(compiled.composeInquiryBody('Authored text', '', search), `Authored text\n\n${dictionary['검색어:']} unknown & query`);
      for (const [id, title, topic, url] of [
        ['01', '오디세이, 어떤 프로젝트인가요? | EP.01', '프로젝트', 'https://www.youtube.com/shorts/lgdE_U85d4I'],
        ['05', '노드, 도대체 뭘 사는 걸까요? | EP.02', '노드', 'https://www.youtube.com/shorts/ZnJChR1Oc10'],
        ['03', 'ODS는 어떻게 만들어지고 배분될까? | EP.03', '프로젝트', 'https://www.youtube.com/shorts/mBJbeowHO_I'],
        ['04', 'ODS 스테이킹, 어떻게 작동할까요? | EP.04', '스테이킹', 'https://www.youtube.com/shorts/6fuUSlkWnpc'],
        ['06', '추천 보상과 VIP 보상은 어떻게 이루어질까요? | EP.05', '계정·도움', 'https://www.youtube.com/shorts/lq0XpqfWpg4'],
        ['02', 'OneAI, 어떤 서비스를 이용할 수 있을까요? | EP.06', '프로젝트', 'https://www.youtube.com/shorts/W0BkfjaXuj8'],
        ['07', '오디세이의 AI 사업은 어디까지 확장될까요? | EP.07', '프로젝트', 'https://www.youtube.com/shorts/j_dO-7a8OSY'],
        ['08', '오디세이가 바라보는 글로벌 비전 | EP.08', '프로젝트', 'https://www.youtube.com/shorts/XwOawZVuo9o'],
      ]) {
        const video = compiled.resolveInquiryContext(`video-${id}`);
        assert.deepEqual(video, { id: `video-${id}`, title: dictionary[title], topic: dictionary[topic], sourceHref: `/${locale}/academy/${id}`, videoUrl: url });
        assert.equal(compiled.inquiryContextHref(`video-${id}`), `/${locale}/support?inquiry=video-${id}#inquiry`);
        const message = compiled.composeInquiryBody('Question', '', video);
        assert.equal(message, `Question\n\n${dictionary['참고 영상:']} ${dictionary[title]}\n${dictionary['학습 페이지:']} https://osey.app/${locale}/academy/${id}\nYouTube: ${url}`);
      }
      assert.equal(compiled.resolveInquiryContext('video-09'), null);
      const selectedNodes = compiled.resolveInquiryContext('nodes-explorer-warrior');
      assert.equal(selectedNodes.title, `${dictionary['노드 비교 ·']} ${dictionary['탐험가']} · ${dictionary['전사']}`);
      assert.equal(selectedNodes.topic, dictionary['노드']);
      assert.equal(selectedNodes.sourceHref, `/${locale}/nodes?nodes=explorer,warrior#node-comparison-title`);
      assert.equal(compiled.inquiryContextHref('nodes-explorer-warrior'), `/${locale}/support?inquiry=nodes-explorer-warrior#inquiry`);
      const staking = compiled.resolveInquiryContext('staking-540');
      assert.equal(staking.title, `${dictionary['스테이킹 기간 ·']} ${dictionary['540일']}`);
      assert.equal(staking.topic, dictionary['스테이킹']);
      assert.equal(staking.sourceHref, `/${locale}/staking?period=540#staking-selection-title`);
      assert.equal(compiled.composeInquiryBody('Question', '', staking), `Question\n\n${dictionary['선택한 조건:']} ${staking.title}\nhttps://osey.app/${locale}/staking?period=540#staking-selection-title`);
      const priorStaking = compiled.resolveInquiryContext('staking-90');
      assert.equal(priorStaking.title, `${dictionary['기존 안내 기간 ·']} ${dictionary['90일']}`);
      assert.equal(priorStaking.sourceHref, `/${locale}/staking?period=90#staking-selection-title`);
    }
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
});


test('supplement inquiry retains its exact video and anchor without replacing the main episode', () => {
  const context = resolveInquiryContext('video-06-1');
  assert.deepEqual(context, { id: 'video-06-1', title: 'VIP 등급은 어떻게 달성할까요? | EP.05-1', topic: '계정·도움', sourceHref: '/academy/06#video-05-1', videoUrl: 'https://www.youtube.com/shorts/DM4ZV21jXyM' });
  assert.equal(resolveInquiryContext('video-06')?.videoUrl, 'https://www.youtube.com/shorts/lq0XpqfWpg4');
  assert.equal(inquiryContextHref('video-06-1'), '/support?inquiry=video-06-1#inquiry');
  for (const value of ['video-06-2', 'video-05-1', 'video-06-01', 'video-06-1%23', 'video-06-1/']) assert.equal(resolveInquiryContext(value), null, value);
  assert.match(composeInquiryBody('Question', '', context), /DM4ZV21jXyM/);
});
