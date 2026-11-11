import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const entry = new URL('../public/sea/file-entry.js', import.meta.url);
function opened(protocol: string, search = '') {
  const destinations: string[] = [];
  runInNewContext(readFileSync(entry, 'utf8'), {
    location: { protocol, search, replace: (url: string) => destinations.push(url) },
    URL, URLSearchParams,
  });
  return destinations;
}
test('opening the source file leads to the live local app, without forwarding file details', () => {
  const room = '123e4567-e89b-42d3-a456-426614174000';
  assert.deepEqual(opened('file:', '?room=' + room + '&hello=quiet&text=private&target=https://outside.invalid'),
    ['http://127.0.0.1:8770/sea?room=' + room + '&hello=quiet']);
  assert.deepEqual(opened('file:', '?room=invalid&hello=untrusted'), ['http://127.0.0.1:8770/sea']);
});
test('normal HTTP and HTTPS sessions retain their origin and saved guest session', () => {
  assert.deepEqual(opened('http:'), []);
  assert.deepEqual(opened('https:'), []);
});
test('the classic entry guard resolves beside both a source file and the HTTP sea page', () => {
  const html = readFileSync(new URL('../public/sea.html', import.meta.url), 'utf8');
  const match = html.match(/<script src="(\.\/sea\/file-entry\.js)"><\/script>/);
  assert.ok(match, 'A relative classic script runs before file-blocked CSS and module imports');
  assert.ok(html.indexOf(match[0]) < html.indexOf('href="/sea/sea.css"'));
  assert.equal(new URL(match[1], 'file:///project/public/sea.html').href, 'file:///project/public/sea/file-entry.js');
  assert.equal(new URL(match[1], 'http://127.0.0.1:8770/sea').href, 'http://127.0.0.1:8770/sea/file-entry.js');
});
