const roomPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const codePattern = /^osey-([a-f0-9]{64})$/;

export function formatRecoveryBackup(code, roomId) {
  const match = typeof code === 'string' && code.match(codePattern);
  if (!match || !roomPattern.test(roomId)) return null;
  return 'osey-v1.' + roomId.toLowerCase() + '.' + match[1];
}

export function parseRecoveryBackup(value, currentRoomId) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  const bundle = text.match(/^osey-v1\.([a-f0-9-]{36})\.([a-f0-9]{64})$/i);
  if (bundle && roomPattern.test(bundle[1])) {
    return { roomId: bundle[1].toLowerCase(), code: 'osey-' + bundle[2].toLowerCase() };
  }
  if (codePattern.test(text) && roomPattern.test(currentRoomId)) return { roomId: currentRoomId.toLowerCase(), code: text };
  return null;
}

export async function restoreRecoveryBackup({ request, backup }) {
  // Bootstrap an empty profile in the saved room without sending this device's
  // optional local appearance preferences over its existing server profile.
  await request('/api/sea/session', { method: 'POST', body: { roomId: backup.roomId } });
  await request('/api/sea/rooms/' + backup.roomId + '/recovery', {
    method: 'POST', body: { action: 'redeem', code: backup.code },
  });
  return backup.roomId;
}
