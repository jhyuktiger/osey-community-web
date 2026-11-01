import assert from 'node:assert/strict';
import test from 'node:test';
import { safeExternalUrl } from '../src/lib/safety.ts';
import { bitcoinEvidenceRecords, bitcoinSectionEvidence } from '../src/data/bitcoin-evidence.ts';
import { bitcoinStudyGuides } from '../src/data/bitcoin-study.ts';

const reviewedFragments = [
  'https://bitcoin.org/en/secure-your-wallet#online',
  'https://bitcoin.org/en/secure-your-wallet#backup',
  'https://bitcoin.org/en/secure-your-wallet#backupmany',
  'https://bitcoin.org/en/secure-your-wallet#offlinetestament',
  'https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki#from-mnemonic-to-seed',
  'https://github.com/bitcoin/bips/blob/master/bip-0032.mediawiki#the-key-tree',
];

test('only explicitly reviewed original-source fragments are allowed without widening publisher access', () => {
  for (const url of reviewedFragments) {
    assert.equal(safeExternalUrl(url), url);
    assert.equal(safeExternalUrl(url + '-unknown'), null);
    assert.equal(safeExternalUrl(url.replace('#', '?action=edit#')), null);
  }
  assert.equal(safeExternalUrl('https://bitcoin.org/en/secure-your-wallet#not-reviewed'), null);
  assert.equal(safeExternalUrl('https://github.com/bitcoin/bips/edit/master/bip-0039.mediawiki#from-mnemonic-to-seed'), null);
});

test('reviewed sections resolve their actual guide sources and other sections have no evidence claim', () => {
  assert.deepEqual(bitcoinEvidenceRecords.map(item => item.slug).sort(), ['custody-and-backups', 'energy-and-mining', 'policy-and-institutions']);
  for (const record of bitcoinEvidenceRecords) {
    const guide = bitcoinStudyGuides.find(item => item.slug === record.slug)!;
    assert.ok(guide);
    assert.match(record.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.deepEqual(record.sections.map(item => item.section).sort(), [0, 1, 2]);
    for (const section of record.sections) {
      assert.ok(guide.sections[section.section]);
      assert.ok(section.references.length >= 1 && section.references.length <= 2);
      const resolved = bitcoinSectionEvidence(record.slug, section.section);
      assert.ok(resolved);
      assert.equal(resolved.references.length, section.references.length);
      assert.equal(resolved.checkedAt, record.checkedAt);
      assert.equal(new Set(resolved.references.map(item => `${item.href}:${item.locator}`)).size, resolved.references.length);
      for (const reference of resolved.references) {
        assert.ok(guide.sourceIds.includes(reference.source.id));
        assert.ok(reference.locator.trim());
        assert.equal(safeExternalUrl(reference.href), reference.href);
        assert.equal(new URL(reference.href).search, '');
        assert.equal(new URL(reference.href).origin, new URL(reference.source.url).origin);
      }
    }
    assert.equal(bitcoinSectionEvidence(record.slug, -1), null);
    assert.equal(bitcoinSectionEvidence(record.slug, 3), null);
  }
  assert.equal(bitcoinSectionEvidence('reading-books-and-research', 0), null);
  assert.equal(bitcoinSectionEvidence('not-published', 0), null);
});
