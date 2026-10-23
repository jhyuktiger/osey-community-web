import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { recordVideoUsage, subscribeVideoUsage } from '../src/i18n/usage-client.ts';

test('a broken optional video transport cannot silence another sink or break playback', () => {
  const received: string[] = [];
  const stopBroken = subscribeVideoUsage(() => { throw Error('optional collector failed'); });
  const stopWorking = subscribeVideoUsage((event, video) => { received.push(`${event}:${video}`); });
  try {
    assert.doesNotThrow(() => recordVideoUsage('video_start', 'W0BkfjaXuj8'));
    assert.deepEqual(received, ['video_start:W0BkfjaXuj8']);
    stopWorking();
    assert.doesNotThrow(() => recordVideoUsage('video_complete', 'W0BkfjaXuj8'));
    assert.equal(received.length, 1);
  } finally { stopBroken(); stopWorking(); }
});

test('legacy yes Do Not Track suppresses both first-party collector registration and player API attachment', () => {
  const source = stripTypeScriptTypes(readFileSync(new URL('../src/i18n/usage-client.ts', import.meta.url), 'utf8')).replace(/^import[^\n]+\n/gm, '').replace(/^export /gm, '');
  let listeners = 0;
  const browser = { addEventListener() { listeners++; }, removeEventListener() {}, doNotTrack: 'yes' };
  const document = { addEventListener() { listeners++; }, removeEventListener() {} };
  const create = new Function('window', 'document', 'navigator', source + '\nreturn createUsageCollector;')(browser, document, { doNotTrack: 'yes' });
  const collector = create();
  assert.equal(listeners, 0); collector.stop();
  const player = stripTypeScriptTypes(readFileSync(new URL('../src/i18n/youtube-player.ts', import.meta.url), 'utf8')).replace(/^import[^\n]+\n/gm, '').replace(/^export /gm, '');
  const embed = new Function('window', 'navigator', player + '\nreturn youtubeEmbedSource;')({ location: { origin: 'https://osey.app' } }, { doNotTrack: 'yes' });
  assert.equal(embed('lgdE_U85d4I'), 'https://www.youtube-nocookie.com/embed/lgdE_U85d4I');
});
