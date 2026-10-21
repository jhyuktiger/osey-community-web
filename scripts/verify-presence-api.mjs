import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3003';
const origin = new URL(base).origin;
const request = (init = {}, suffix = '') => fetch(origin + '/api/presence' + suffix, { method: 'POST', headers: { Origin: origin }, ...init });
const first = await request();
assert.equal(first.status, 200);
assert.equal(first.headers.get('cache-control'), 'no-store');
assert.equal(first.headers.get('access-control-allow-origin'), null);
const cookie = first.headers.get('set-cookie');
assert.match(cookie, /Max-Age=300; Path=\/api\/presence; Secure; HttpOnly; SameSite=Strict/);
const body = await first.json();
assert.deepEqual(Object.keys(body).sort(), ['active', 'available', 'windowSeconds']);
assert.equal(body.available, true);
assert.equal(body.windowSeconds, 300);
assert.ok(Number.isInteger(body.active) && body.active >= 1 && body.active <= 1000);
const repeated = await request({ headers: { Origin: origin, Cookie: cookie.split(';')[0] } });
assert.equal(repeated.status, 200);
assert.equal(repeated.headers.get('set-cookie').split(';')[0], cookie.split(';')[0], 'Existing browsers reuse their short-lived identity');
for (const [init, suffix, status] of [
  [{ method: 'GET' }, '', 405],
  [{ headers: { Origin: 'https://cross-origin.invalid' } }, '', 403],
  [{ headers: {} }, '', 403],
  [{ body: 'must not collect this' }, '', 400],
  [{}, '?query=must-not-collect', 400],
]) {
  const response = await request(init, suffix);
  assert.equal(response.status, status);
  assert.deepEqual(await response.json(), { available: false });
  assert.equal(response.headers.get('set-cookie'), null);
}
for (const route of ['/', '/academy', '/guides', '/en', '/es/support', '/brand/osey-academy-guide-gesture-v1.webp']) assert.equal((await fetch(base + route, { method: 'HEAD' })).status, 200, route);
assert.equal((await fetch(base + '/definitely-not-an-osey-page', { method: 'HEAD' })).status, 404);
const report = { base, checkedAt: new Date().toISOString(), initialActiveBrowsers: body.active, cookieDeduplication: true, sameOriginAndBodyValidation: true, staticRoutesIndependent: true, missingRouteStatus: 404 };
const directory = process.env.TEST_REPORT_DIR || 'test-results/presence-api';
await fs.mkdir(directory, { recursive: true });
await fs.writeFile(directory + '/report.json', JSON.stringify(report, null, 2) + '\n');
console.log('PASS real presence API: cookie reuse, expiry attributes, no-store, no CORS, method/origin/body/query rejection, static routes and404.');
