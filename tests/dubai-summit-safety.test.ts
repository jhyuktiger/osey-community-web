import assert from 'node:assert/strict';
import test from 'node:test';
import { safeExternalUrl } from '../src/lib/safety.ts';

const approved = [
  'https://global-odyssey.notion.site/ODYSSEY-VIP-411f7eb8fd22808f852df4595fe82c80?source=copy_link',
  'https://global-odyssey.notion.site/ODYSSEY-Global-VIP-Node-Leaders-Summit-Dubai-Event-Highlights-Recap-415f7eb8fd2280eba43ecab944c45423?source=copy_link',
  'https://global-odyssey.notion.site/ODYSSEY-VIP-415f7eb8fd2280959cc1c8e4ab492c63?source=copy_link',
  'https://global-odyssey.notion.site/ODYSSEY-VIP-415f7eb8fd228061b39ad73277667e5a?source=copy_link',
  'https://global-odyssey.notion.site/ODYSSEY-H-i-ngh-Th-l-nh-Node-VIP-To-n-c-u-t-i-Dubai-Nh-n-l-i-nh-ng-kho-nh-kh-c-n-i-b-t-415f7eb8fd228028881bec0fe497346b?source=copy_link',
];

test('the five supplied recap links can open through the existing safe external resource component', () => {
  for (const href of approved) assert.equal(safeExternalUrl(href), href);
});

test('recap approval does not allow other Notion pages, parameters, redirects or lookalike hosts', () => {
  for (const href of approved) for (const rejected of [
    href.replace('https:', 'http:'), href.replace('global-odyssey.notion.site', 'global-odyssey.notion.site.evil.test'),
    href.replace('https://', 'https://user@'), href + '&ref=someone', href + '#other',
    href.replace('source=copy_link', 'source=another'),
  ]) assert.equal(safeExternalUrl(rejected), null, rejected);
  assert.equal(safeExternalUrl('https://global-odyssey.notion.site/'), null);
  assert.equal(safeExternalUrl('https://global-odyssey.notion.site/another-page?source=copy_link'), null);
});
