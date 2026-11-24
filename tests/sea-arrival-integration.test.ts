import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const source = readFileSync(new URL('../public/sea/app.js', import.meta.url), 'utf8');
const room = '44444444-4444-4444-8444-444444444444';
const meet = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const { isMeetInviteToken } = await import(new URL('../public/sea/meet-invite.js', import.meta.url).href);
const { isSkippingChallengeToken } = await import(new URL('../public/sea/skipping-challenge.js', import.meta.url).href);
const { isSledChallengeToken } = await import(new URL('../public/sea/sled-records.js', import.meta.url).href);
const { getBoatReplyToken } = await import(new URL('../public/sea/boat-replies-ui.js', import.meta.url).href);
const { readSeaEntryIntent, resolveSeaArrival } = await import(new URL('../public/sea/entry-intent.js', import.meta.url).href);

function entry(search: string, hash = '') {
  const location = new URL('https://osey.app/sea' + search + hash);
  const context = createContext({ location, URLSearchParams, getBoatReplyToken, isMeetInviteToken,
    isSkippingChallengeToken, isSledChallengeToken, readSeaEntryIntent });
  const begin = Math.max(source.indexOf('const params = new URLSearchParams'), source.indexOf('const entryIntent ='));
  assert.ok(begin >= 0, 'initial entry parsing is available');
  const body = source.slice(begin, source.indexOf('let meetInvite ='));
  runInContext(body, context);
  return runInContext('({requestedRoom,invited,pendingMeet,pendingReply,pendingSkipping,pendingSledChallenge})', context);
}

test('a real meet-only invitation is classified before the initial profile is shown', () => {
  const state = entry('?room=' + room + '&meet=' + meet);
  assert.equal(state.invited, true);
  assert.equal(state.pendingMeet, meet);
});

test('unrecognized greeting text cannot masquerade as a friend invitation', () => {
  assert.equal(entry('?room=' + room + '&hello=arbitrary').invited, false);
});

test('duplicate room parameters cannot select one beach and one incoming action arbitrarily', () => {
  const state = entry('?room=' + room + '&room=' + room + '&sled=' + 'a'.repeat(32));
  assert.equal(state.requestedRoom, null);
  assert.equal(state.pendingSledChallenge, null);
  assert.equal(state.invited, false);
});

function arrival(search: string, acceptedRoom: string, profileChosen = false, recovered = false) {
  const location = new URL('https://osey.app/sea' + search);
  const context = createContext({ entryIntent:readSeaEntryIntent(location), roomId:acceptedRoom, justRecovered:recovered,
    hasChosenProfile:() => profileChosen, resolveSeaArrival, createReturnSummary:() => null, returnSummary:null, createArrivalGuidance:() => ({}), greeting:'rest', params:location.searchParams, greetings:{rest:'hello'},
    invited:false, needsFirstStep:false, arrivalGuidance:null });
  const start = source.indexOf('  const arrival = resolveSeaArrival(');
  const oldStart = source.lastIndexOf('  needsFirstStep =');
  const begin = start >= 0 ? start : oldStart;
  const end = source.indexOf('  const current = new URL(location.href);', begin);
  assert.ok(begin >= 0 && end > begin, 'startup arrival block is available');
  runInContext(source.slice(begin, end), context);
  return { invited:context.invited, showFirstStep:context.needsFirstStep };
}

test('accepted invitation suppresses the generic first-step card for a new or recovered profile', () => {
  for (const recovered of [false, true]) {
    assert.deepEqual(arrival('?room=' + room + '&meet=' + meet, room, false, recovered), { invited:true, showFirstStep:false });
  }
});

test('server room mismatch drops invitation guidance and restores ordinary first-visit eligibility', () => {
  assert.deepEqual(arrival('?room=' + room + '&sled=' + 'a'.repeat(32), '55555555-5555-4555-8555-555555555555'), { invited:false, showFirstStep:true });
  assert.deepEqual(arrival('?room=' + room, room, true), { invited:false, showFirstStep:false });
});

test('a compound initial URL schedules only the landing purpose, rather than a second surprise activity on close',()=>{
 const query='?room='+room+'&sled='+'b'.repeat(32)+'&skip='+'c'.repeat(32);
 const reply=entry(query,'#reply='+'a'.repeat(64));assert.equal(reply.pendingReply,'a'.repeat(64));assert.equal(reply.pendingSledChallenge,null);assert.equal(reply.pendingSkipping,null);
 const meeting=entry(query+'&meet='+meet,'#reply='+'a'.repeat(64));assert.equal(meeting.pendingMeet,meet);assert.equal(meeting.pendingReply,null);assert.equal(meeting.pendingSledChallenge,null);assert.equal(meeting.pendingSkipping,null);
});
