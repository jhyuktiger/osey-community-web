const MESSAGES = {
  admin_auth_required: '운영자 로그인을 다시 확인해 주세요.',
  admin_forbidden: '이 계정에는 운영 권한이 없습니다.',
  admin_not_configured: '운영자 로그인 연결이 필요합니다.',
  temporarily_unavailable: '지금은 운영 정보를 불러올 수 없습니다. 잠시 후 다시 시도해 주세요.',
  conflict: '다른 변경이 먼저 반영되었습니다. 새로고침한 뒤 확인해 주세요.',
  invalid_request: '요청을 확인할 수 없습니다. 화면을 새로고침해 주세요.',
};
export function isActiveExpiry(value, now = Date.now()) {
  if (typeof value !== 'number' && typeof value !== 'string') return false;
  const expiresAt = new Date(value).getTime();
  return Number.isFinite(expiresAt) && expiresAt > now;
}
export function mergeReportUpdate(report, response) {
  return { ...report, ...(response.report || response) };
}
export class AdminError extends Error {
  constructor(code = 'temporarily_unavailable', status = 0) {
    super(MESSAGES[code] || MESSAGES.temporarily_unavailable);
    this.name = 'AdminError'; this.code = code; this.status = status;
  }
}
export function createAdminClient(fetcher = globalThis.fetch.bind(globalThis)) {
  async function request(path, { method = 'GET', body, signal } = {}) {
    let response;
    try {
      response = await fetcher(`/api/sea/admin${path}`, {
        method, credentials: 'same-origin', cache: 'no-store', signal,
        headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      throw new AdminError();
    }
    let data;
    try { data = await response.json(); } catch { throw new AdminError('temporarily_unavailable', response.status); }
    if (!response.ok) {
      const raw = typeof data?.error === 'string' ? data.error : data?.error?.code;
      const fallback = response.status === 401 ? 'admin_auth_required' : response.status === 403 ? 'admin_forbidden' : response.status === 409 ? 'conflict' : 'temporarily_unavailable';
      throw new AdminError(Object.hasOwn(MESSAGES, raw) ? raw : fallback, response.status);
    }
    return data;
  }
  const query = (params = {}) => {
    const search = new URLSearchParams();
    for (const key of ['status', 'cursor']) if (params[key]) search.set(key, params[key]);
    return search.size ? `?${search}` : '';
  };
  return {
    session: (options) => request('/session', options),
    overview: (options) => request('/overview', options),
    reports: (params, options) => request(`/reports${query(params)}`, options),
    rooms: (params, options) => request(`/rooms${query(params)}`, options),
    room: (id, options) => request(`/rooms/${encodeURIComponent(id)}`, options),
    audit: (params, options) => request(`/audit${query(params)}`, options),
    updateReport: (id, body) => request(`/reports/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
    action: (body) => request('/actions', { method: 'POST', body }),
  };
}

// Both abort and generation checks are needed when a transport ignores abort.
export function createLatestRequest() {
  let generation = 0, controller;
  return {
    cancel() { generation++; controller?.abort(); },
    async run(task, accept, reject = () => {}) {
      const current = ++generation; controller?.abort(); controller = new AbortController();
      try {
        const result = await task(controller.signal);
        if (current === generation) accept(result);
      } catch (error) {
        if (current === generation && error?.name !== 'AbortError') reject(error);
      }
    },
  };
}
