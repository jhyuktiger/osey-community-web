import assert from 'node:assert/strict';
import test from 'node:test';
import { selectHomeAcademyContinuation as select } from '../src/lib/academy-resume.ts';

test('fresh home renders the first reading with its introductory path before storage is available', () => {
  const target = select(null, []);
  assert.equal(target.kind, 'lesson');
  assert.equal(target.id, '01');
  assert.equal(target.href, '/academy/01?learning=overview#lesson-summary');
  assert.equal(target.selection.mode, 'start');
  assert.ok(target.path);
  assert.equal(target.path.index, 0);
  assert.equal(target.path.total, 3);
});

test('home resumes an unread ordinary story and advances an already read ordinary story', () => {
  const unread = select('04', ['01']);
  assert.equal(unread.kind, 'lesson');
  assert.equal(unread.id, '04');
  assert.equal(unread.href, '/academy/04#lesson-summary');
  assert.equal(unread.selection.mode, 'resume');
  assert.equal(unread.path, null);
  const next = select('02', ['01', '02']);
  assert.equal(next.id, '03');
  assert.equal(next.href, '/academy/03#lesson-summary');
  assert.equal(next.selection.mode, 'next');
  assert.equal(select(null, ['01', '02']).href, '/academy/03#lesson-summary', 'Read-only history follows the same next-unread action');
});

test('home retains validated overview order and derives position from the selected destination', () => {
  const second = select('01', ['01'], { id: '01', topic: 'overview' });
  assert.equal(second.href, '/academy/02?learning=overview#lesson-summary');
  assert.ok(second.path);
  assert.equal(second.path.index, 1);
  assert.equal(second.path.total, 3);
  const third = select('02', ['01', '02'], { id: '02', topic: 'overview' });
  assert.equal(third.href, '/academy/05?learning=overview#lesson-summary');
  assert.ok(third.path);
  assert.equal(third.path.index, 2);
  const wrapped = select('05', ['05'], { id: '05', topic: 'overview' });
  assert.equal(wrapped.href, '/academy/01?learning=overview#lesson-summary');
  assert.ok(wrapped.path);
  assert.equal(wrapped.path.index, 0);
});

test('home identifies the exact selected guide after a specialist lesson is marked read', () => {
  const target = select('05', ['05'], { id: '05', topic: 'nodes' });
  assert.equal(target.kind, 'guide');
  assert.equal(target.id, 'node-basics');
  assert.equal(target.href, '/guides/node-basics?learning=nodes');
  assert.ok(target.path);
  assert.equal(target.path.index, 1);
  assert.equal(target.path.total, 3);
});

test('overview completion goes to its checklist and ordinary eight-story completion goes to the library', () => {
  const path = select('05', ['01', '02', '05'], { id: '05', topic: 'overview' });
  assert.equal(path.kind, 'checklist');
  assert.equal(path.id, null);
  assert.equal(path.href, '/start#participation-checklist');
  assert.equal(path.selection.mode, 'path-complete');
  const full = select('08', ['01', '02', '03', '04', '05', '06', '07', '08']);
  assert.equal(full.kind, 'library');
  assert.equal(full.id, null);
  assert.equal(full.href, '/academy');
  assert.equal(full.selection.mode, 'complete');
});

test('home cannot promote malformed contexts, foreign URLs or Bitcoin progress into an ODYSSEY path', () => {
  for (const context of [null, [], 'overview', { id: '01', topic: 'overview' }, { id: '02', topic: 'nodes' },
    { id: '02', topic: 'overview', href: '//evil.example/' }, { id: '02', topic: 'overview&learning=nodes' }]) {
    const target = select('02', ['01', '02', 'bitcoin-03', 'unknown'], context);
    assert.equal(target.href, '/academy/03#lesson-summary', JSON.stringify(context));
    assert.equal(target.path, null);
  }
  for (const last of ['bitcoin-02', '/academy/04', '//evil.example', '01 ', '09']) {
    const target = select(last, ['bitcoin-01', 'unknown']);
    assert.equal(target.href, '/academy/01?learning=overview#lesson-summary');
    assert.equal(target.selection.mode, 'start');
  }
});
