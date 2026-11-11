export function createSeaApi({ fetcher = globalThis.fetch, createApiError, timeoutMs = 12000 }) {
  return async function api(path, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    let httpError;
    try {
      const response = await fetcher(path, {
        method: options.method || 'GET', credentials: 'same-origin', cache: 'no-store', signal: controller.signal,
        ...(options.keepalive ? { keepalive: true } : {}),
        headers: { Accept: 'application/json', ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
        ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      });
      if (response.status === 204) return null;
      // Await the entire body inside this boundary. Returning its promise would
      // clear the deadline early and let parse failures bypass sanitization.
      const data = await response.json();
      if (!response.ok) {
        const code = data && typeof data === 'object' && !Array.isArray(data)
          && typeof data.error === 'string' && /^[a-z][a-z0-9_]{0,79}$/.test(data.error)
          ? data.error : undefined;
        httpError = createApiError(code, response.status); throw httpError;
      }
      return data;
    } catch (error) {
      if (error === httpError && httpError) throw error;
      throw new Error('연결이 끊겼어요. 입력한 내용은 그대로 두었으니 다시 시도해주세요.');
    } finally { clearTimeout(timeout); }
  };
}
