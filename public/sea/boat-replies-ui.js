const replyToken = /^[a-f0-9]{64}$/;
const roomIdPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const replyLimit = 80;
const expiryFormat = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const unavailable = '이 종이배를 열 수 없어요. 다른 사람이 먼저 열었거나 링크 사용이 끝났을 수 있어요.';
const statusLabels = { waiting: '아직 열지 않았어요', opened: '답장을 기다리는 중', answered: '답장 도착' };

export function getBoatReplyToken(location) {
  const rooms = new URLSearchParams(location.search).getAll('room');
  const tokens = new URLSearchParams(location.hash.slice(1)).getAll('reply');
  return rooms.length === 1 && roomIdPattern.test(rooms[0]) && tokens.length === 1 && replyToken.test(tokens[0]) ? tokens[0] : null;
}

export function buildBoatReplyUrl(location, roomId, token) {
  const url = new URL('/sea', location.origin);
  url.searchParams.set('room', roomId);
  url.hash = new URLSearchParams({ reply: token }).toString();
  return url.href;
}

export function createBoatRepliesUi({ document, request, location, getRoomId, copy, onInviteOpened, onRead }) {
  let currentView;
  const readThreads = new Set();
  const ask = (action, fields = {}) => request({ action, ...fields });
  const boatName = number => '종이배 ' + String(number).padStart(2, '0');
  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }
  function button(label, action, kind = 'sea-secondary') {
    const element = node('button', kind, label);
    element.type = 'button';
    if (action) element.addEventListener('click', () => action(element));
    return element;
  }
  const note = text => node('p', 'sea-copy', text);
  function heading(text) {
    const title = node('h3', 'sea-reply-heading', text);
    title.tabIndex = -1;
    return title;
  }
  function letter(label, text) {
    const section = node('div', 'sea-reply-letter');
    section.append(node('p', 'sea-label', label), node('p', 'sea-letter', text));
    return section;
  }
  function errorMessage(error) {
    if (error?.code === 'boat_reply_unavailable') return unavailable;
    if (error?.code === 'boat_reply_already_sent') return '이미 답장을 보냈어요. 새로고침하면 보낸 답장을 볼 수 있어요.';
    if (error?.code === 'invalid_text') return '답장을 1자 이상 80자 이내로 적어 주세요.';
    if (error?.status === 429) return '요청이 많아요. 잠시 뒤 다시 시도해 주세요.';
    return error?.message || '잠시 뒤 다시 시도해 주세요.';
  }
  function region() {
    const element = node('section', 'sea-boat-replies');
    const content = node('div', 'sea-reply-content');
    const status = node('p', 'sea-reply-status');
    status.setAttribute('role', 'status');
    status.tabIndex = -1;
    element.append(content, status);
    let busy = false;
    let queuedRefresh = false;
    function say(message) { status.textContent = message; }
    function show(...children) { content.replaceChildren(...children); }
    function refresh(boatId) {
      const reload = view.reload;
      if (!element.isConnected || !reload || (boatId && reload.boatId && reload.boatId !== boatId)) return;
      if (busy) queuedRefresh = true;
      else void reload.load();
    }
    async function run(trigger, pending, task, failed = error => say(errorMessage(error))) {
      if (busy) return;
      const focused = document.activeElement;
      const wasFocused = trigger ? focused === trigger : element.contains(focused);
      busy = true;
      if (trigger) trigger.disabled = true;
      content.setAttribute('aria-busy', 'true');
      say(pending);
      try {
        await task();
        if (status.textContent === pending) say('');
      } catch (error) {
        if (element.isConnected) failed(error);
      } finally {
        busy = false;
        content.removeAttribute('aria-busy');
        if (trigger) trigger.disabled = false;
        if (wasFocused && element.isConnected && document.activeElement === document.body) {
          const target = focused.isConnected ? focused : content.querySelector('h3, button') || status;
          target.focus({ preventScroll: true });
        }
        if (queuedRefresh) {
          queuedRefresh = false;
          refresh();
        }
      }
    }
    const view = { element, show, say, run, refresh, reload: null };
    currentView = view;
    return view;
  }
  function compose(view, thread, redraw, draft, readFailed) {
    const form = node('form', 'sea-reply-form');
    const input = node('textarea', 'sea-textarea');
    input.id = 'sea-boat-reply-text';
    input.rows = 3;
    input.autocomplete = 'off';
    input.value = draft;
    input.setAttribute('aria-describedby', 'sea-boat-reply-count');
    const label = node('label', 'sea-label', '답장');
    label.htmlFor = input.id;
    const counter = node('p', 'sea-counter');
    counter.id = 'sea-boat-reply-count';
    const send = button('답장 보내기', null, 'sea-primary');
    send.type = 'submit';
    function update() {
      const length = [...input.value].length;
      const tooLong = length > replyLimit;
      counter.textContent = length + ' / ' + replyLimit;
      input.setAttribute('aria-invalid', String(tooLong));
      send.disabled = !input.value.trim() || tooLong;
    }
    input.addEventListener('input', update);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (send.disabled) return;
      input.readOnly = true;
      view.run(send, '답장을 보내는 중…', async () => {
        const result = await ask('reply-send', { threadId: thread.threadId, text: input.value });
        if (!view.element.isConnected) return;
        redraw(result.thread);
        view.say('답장을 보냈어요.');
      }, readFailed).finally(() => { input.readOnly = false; update(); });
    });
    const field = node('div');
    field.append(label, input, counter);
    form.append(field, send);
    update();
    return form;
  }
  function showThread(view, thread, { back, ownerEmpty } = {}) {
    if (!view.element.isConnected) return;
    const redraw = next => showThread(view, next, { back, ownerEmpty });
    const readFailed = error => {
      if (error?.code === 'boat_reply_unavailable') {
        if (ownerEmpty) ownerEmpty();
        else {
          view.reload = null;
          view.show(...(back ? [back()] : []));
        }
      }
      view.say(errorMessage(error));
    };
    const owner = thread.role === 'owner';
    const content = ownerEmpty
      ? [heading('답장 링크')]
      : [heading(boatName(thread.number)), letter('배에 담은 글', thread.original || '글 없이 띄운 배예요.')];
    if (thread.reply) content.push(letter(owner ? '받은 답장' : '보낸 답장', thread.reply.text));
    else if (owner) content.push(note(thread.status === 'waiting' ? '아직 친구가 열지 않았어요.' : '친구가 종이배를 열었어요. 답장을 기다리고 있어요.'));
    else {
      const draft = view.element.querySelector('textarea')?.value || '';
      content.push(note('답장은 한 번 보낼 수 있어요.'), compose(view, thread, redraw, draft, readFailed));
    }

    if (owner && thread.token) {
      const url = buildBoatReplyUrl(location, getRoomId(), thread.token);
      const input = node('input', 'sea-readonly-link');
      input.type = 'text';
      input.readOnly = true;
      input.setAttribute('aria-label', '종이배 답장 링크');
      input.value = url;
      const copyLink = button('답장 링크 복사', trigger => view.run(trigger, '링크를 복사하는 중…', async () => {
        try {
          await copy(url);
          view.say('링크를 복사했어요. 답장을 받을 친구 한 사람에게 보내 주세요.');
        } catch {
          if (!input.isConnected) return;
          input.focus();
          input.select();
          view.say('선택한 주소를 복사해 주세요.');
        }
      }), 'sea-primary');
      content.push(input, copyLink);
    }
    if (thread.status === 'waiting') {
      content.push(node('p', 'sea-reply-expiry', '링크는 ' + expiryFormat.format(thread.expiresAt) + '까지 열 수 있어요.'));
    } else if (thread.reply) content.push(note('두 글은 각자의 답장 목록에 남아요.'));

    const reload = trigger => view.run(trigger, '종이배를 확인하는 중…', async () => {
      const result = await ask('reply-open', { threadId: thread.threadId });
      redraw(result.thread);
    }, readFailed);
    if (!ownerEmpty) view.reload = { boatId: thread.boatId, load: reload };
    const actions = node('div', 'sea-reply-actions');
    actions.append(button('새로고침', reload));
    if (back) actions.append(back());
    if (owner) {
      const confirm = node('div', 'sea-reply-confirm');
      confirm.id = 'sea-reply-revoke-confirm';
      confirm.hidden = true;
      const showConfirm = button('링크 닫기', () => {
        confirm.hidden = false;
        showConfirm.setAttribute('aria-expanded', 'true');
        confirmButton.focus();
      }, 'sea-danger');
      showConfirm.setAttribute('aria-controls', confirm.id);
      showConfirm.setAttribute('aria-expanded', 'false');
      const confirmActions = node('div', 'sea-reply-actions');
      const confirmButton = button('이 링크 닫기', trigger => view.run(trigger, '링크를 닫는 중…', async () => {
        try { await ask('reply-revoke', { threadId: thread.threadId }); }
        catch (error) { if (error?.code !== 'boat_reply_unavailable') throw error; }
        if (!view.element.isConnected) return;
        if (ownerEmpty) ownerEmpty();
        else {
          view.reload = null;
          view.show(...(back ? [back()] : []));
        }
        view.say('링크를 닫았어요.');
      }), 'sea-danger');
      confirmActions.append(button('취소', () => {
        confirm.hidden = true;
        showConfirm.setAttribute('aria-expanded', 'false');
        showConfirm.focus();
      }), confirmButton);
      confirm.append(note('링크를 닫으면 친구의 열람이 끝나고 받은 답장도 지워져요.'), confirmActions);
      actions.append(showConfirm);
      content.push(actions, confirm);
    } else content.push(actions);
    view.show(...content);
    if (owner && thread.reply && !document.hidden && !readThreads.has(thread.threadId)) {
      readThreads.add(thread.threadId);
      void ask('reply-read', { threadId: thread.threadId }).then(() => onRead?.()).catch(() => readThreads.delete(thread.threadId));
    }
  }
  function renderOwner(boatId) {
    const view = region();
    view.element.classList.add('sea-boat-replies-embedded');
    const showEmpty = () => view.show(
      heading('답장 링크'),
      note('링크를 처음 여는 친구 한 사람이 배에 담은 글을 읽고 답장할 수 있어요. 링크는 만든 뒤 7일 동안 열려요.'),
      button('이 배의 답장 링크 만들기', trigger => view.run(trigger, '답장 링크를 만드는 중…', async () => {
        const result = await ask('reply-create', { boatId });
        showThread(view, result.thread, { ownerEmpty: showEmpty });
      }), 'sea-primary'),
    );
    const load = trigger => view.run(trigger, '답장 링크를 확인하는 중…', async () => {
      const result = await ask('reply-open', { boatId });
      if (!view.element.isConnected) return;
      if (result.thread) showThread(view, result.thread, { ownerEmpty: showEmpty });
      else showEmpty();
    }, error => {
      view.show(button('다시 시도', load));
      view.say(errorMessage(error));
    });
    view.reload = { boatId, load };
    void load();
    return view.element;
  }
  function renderInvite(token) {
    const view = region();
    view.show(note('종이배를 열면 이 브라우저에서 글을 읽고 한 번 답장할 수 있어요. 열어 본 배는 답장 목록에서 다시 볼 수 있어요.'),
      button('종이배 열기', trigger => view.run(trigger, '종이배를 여는 중…', async () => {
        const result = await ask('reply-open', { token });
        if (!view.element.isConnected) return;
        showThread(view, result.thread);
        onInviteOpened?.(token);
      }, error => {
        if (error?.code === 'boat_reply_unavailable') view.show(note(unavailable));
        else view.say(errorMessage(error));
      }), 'sea-primary'));
    return view.element;
  }
  function renderInbox() {
    const view = region();
    const back = () => button('답장 목록', load);
    const load = trigger => view.run(trigger, '답장 목록을 불러오는 중…', async () => {
      view.reload = { load };
      const { threads } = await ask('reply-list');
      if (!view.element.isConnected) return;
      const list = node('div', 'sea-list sea-reply-list');
      for (const thread of threads) {
        const row = button(boatName(thread.number), active => view.run(active, '종이배를 불러오는 중…', async () => {
          const result = await ask('reply-open', { threadId: thread.threadId });
          showThread(view, result.thread, { back });
        }), 'sea-boat-row');
        const title = node('span', 'sea-boat-title', boatName(thread.number));
        const kind = thread.role === 'owner' ? '내가 공유한 배' : '받은 배';
        const status = thread.unread ? '새 답장' : thread.role === 'recipient' && thread.status === 'answered' ? '답장 보냄' : statusLabels[thread.status];
        row.replaceChildren(title, node('span', 'sea-boat-meta', kind + ' · ' + status));
        list.append(row);
      }
      view.show(threads.length ? list : note('열어 본 종이배와 내가 공유한 종이배가 여기에 표시돼요.'), button('새로고침', load));
    }, error => {
      view.show(button('다시 시도', load));
      view.say(errorMessage(error));
    });
    void load();
    return view.element;
  }
  return { renderOwner, renderInvite, renderInbox, refresh: boatId => currentView?.refresh(boatId) };
}
