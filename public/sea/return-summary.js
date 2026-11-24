function readCount(value) {
  if (value?.status === 'pending') return { status: 'pending' };
  if (value?.status === 'ready' && Number.isSafeInteger(value.count) && value.count >= 0) return { status: 'ready', count: value.count };
  return { status: 'unavailable' };
}

/** Page-local news only. Existing private views own reading and acknowledgement. */
export function createReturnSummary({ arrivalKind } = {}) {
  const eligible = arrivalKind === 'returning';
  let dismissed = false;
  let replies = { status: 'pending' }, sled = { status: 'pending' };
  return {
    update({ replies: nextReplies, sled: nextSled } = {}) {
      if (nextReplies !== undefined) replies = readCount(nextReplies);
      if (nextSled !== undefined) sled = readCount(nextSled);
    },
    dismiss() { dismissed = true; },
    getState({ blocked = false } = {}) {
      const state = {
        visible: false, replies: { ...replies }, sled: { ...sled },
        title: '돌아오셨군요', message: '', actions: [],
      };
      if (!eligible || dismissed || replies.status === 'pending' || sled.status === 'pending') return state;

      const news = [];
      if (replies.status === 'ready' && replies.count > 0) {
        news.push('새 답장 ' + replies.count + '개');
        state.actions.push({ action: 'boat-replies', label: '답장 보기 · ' + replies.count + '개' });
      }
      if (sled.status === 'ready' && sled.count > 0) {
        news.push('새 도전 결과 ' + sled.count + '개');
        state.actions.push({ action: 'sled-inbox', label: '도전 결과 · ' + sled.count + '개' });
      }
      if (news.length) {
        state.message = news.join('와 ') + '가 있어요.';
        if (replies.status === 'unavailable') state.message += ' 답장은 확인하지 못했어요.';
        if (sled.status === 'unavailable') state.message += ' 도전 결과는 확인하지 못했어요.';
      } else if (replies.status === 'ready' && sled.status === 'ready') {
        state.message = '새 답장과 새 도전 결과는 없어요. 내 썰매 기록을 다시 볼까요?';
        state.actions.push({ action: 'sled-records', label: '내 썰매 기록 보기' });
      }
      state.visible = state.actions.length > 0 && blocked !== true;
      return state;
    },
  };
}
