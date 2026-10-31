import assert from 'node:assert/strict';
import test from 'node:test';
import robots from '../src/app/robots.ts';
import sitemap from '../src/app/sitemap.ts';
import { languageAlternates } from '../src/i18n/locales.ts';
import { indexablePaths, indexingMetadata, isPublicIndexingEnabled } from '../src/lib/indexing-policy.ts';

const approvedPaths = [
  '/', '/about', '/start', '/guides', '/guides/project-overview',
  '/guides/botchain-carypact', '/guides/wallet-check', '/guides/reading-sources', '/academy', '/academy/01',
  '/academy/bitcoin', '/academy/bitcoin/resources', '/academy/bitcoin/money-and-trust',
  '/academy/bitcoin/what-is-bitcoin', '/academy/bitcoin/blocks-miners-and-nodes',
  '/academy/bitcoin/wallets-and-keys', '/academy/bitcoin/transactions-and-fees',
  '/academy/bitcoin/lightning-payments', '/academy/bitcoin/risks-and-scams', '/academy/bitcoin/reading-and-verifying',
  '/academy/bitcoin/topics/money-history',
  '/academy/bitcoin/topics/bitcoin-origins',
  '/academy/bitcoin/topics/cryptography-and-consensus',
  '/academy/bitcoin/topics/utxo-and-privacy',
  '/academy/bitcoin/topics/saving-and-risk',
  '/academy/bitcoin/topics/volatility-and-bias',
  '/academy/bitcoin/topics/charts-and-data',
  '/academy/bitcoin/topics/myths-and-limits',
  '/academy/bitcoin/topics/energy-and-mining',
  '/academy/bitcoin/topics/upgrades-and-scaling',
  '/academy/bitcoin/topics/policy-and-institutions',
  '/academy/bitcoin/topics/reading-books-and-research',
  '/academy/bitcoin/topics/economic-role',
  '/academy/bitcoin/topics/custody-and-backups',
  '/academy/bitcoin/topics/lightning-in-practice',
  '/academy/bitcoin/topics/payments-and-refunds',
  '/academy/bitcoin/topics/merchants-and-records',
  '/academy/bitcoin/topics/gifts-and-communities',
];

function withIndexingEnvironment(siteUrl: string | undefined, mode: string | undefined, run: () => void) {
  const previousUrl = process.env.SITE_URL;
  const previousMode = process.env.SITE_INDEXING;
  try {
    if (siteUrl === undefined) delete process.env.SITE_URL;
    else process.env.SITE_URL = siteUrl;
    if (mode === undefined) delete process.env.SITE_INDEXING;
    else process.env.SITE_INDEXING = mode;
    run();
  } finally {
    if (previousUrl === undefined) delete process.env.SITE_URL;
    else process.env.SITE_URL = previousUrl;
    if (previousMode === undefined) delete process.env.SITE_INDEXING;
    else process.env.SITE_INDEXING = previousMode;
  }
}

test('approved production mode allows crawlers to read page-level noindex and advertises the sitemap', () => {
  withIndexingEnvironment('https://osey.app', 'public-guides', () => {
    assert.deepEqual(robots(), {
      rules: [
        { userAgent: ['kakaotalk-scrap', 'facebookexternalhit', 'Twitterbot'], allow: '/' },
        { userAgent: '*', allow: '/' },
      ],
      sitemap: 'https://osey.app/sitemap.xml',
    });
  });
});

test('indexing requires the explicit mode and the exact production origin', () => {
  for (const siteUrl of ['https://osey.app', 'https://osey.app/']) {
    assert.equal(isPublicIndexingEnabled(siteUrl, 'public-guides'), true);
    assert.deepEqual(indexablePaths(siteUrl, 'public-guides'), approvedPaths);
  }
  withIndexingEnvironment(undefined, undefined, () => {
    const rejectedConfigurations = [
      [undefined, undefined], [undefined, 'public-guides'], ['https://osey.app', undefined],
      ['https://osey.app', ''], ['https://osey.app', 'public'], ['https://osey.app', 'PUBLIC-GUIDES'],
      ['http://osey.app', 'public-guides'], ['https://www.osey.app', 'public-guides'],
      ['http://127.0.0.1:3001', 'public-guides'], ['https://preview.workers.dev', 'public-guides'],
      ['https://osey.app:443', 'public-guides'], ['https://osey.app:8443', 'public-guides'],
      ['https://user@osey.app', 'public-guides'], ['https://user:pass@osey.app', 'public-guides'],
      ['https://osey.app?preview=1', 'public-guides'], ['https://osey.app/#preview', 'public-guides'],
      ['https://osey.app/path', 'public-guides'], ['https://osey.app.evil.test', 'public-guides'],
      [' https://osey.app ', 'public-guides'], ['https://osey.app//', 'public-guides'],
    ];
    for (const [siteUrl, mode] of rejectedConfigurations) {
      assert.equal(isPublicIndexingEnabled(siteUrl, mode), false, `${siteUrl}, ${mode}`);
      assert.deepEqual(indexablePaths(siteUrl, mode), [], `${siteUrl}, ${mode}`);
      assert.deepEqual(indexingMetadata('/about', siteUrl, mode), {
        robots: { index: false, follow: false }, alternates: { canonical: 'https://osey.app/about', languages: languageAlternates('/about') },
      });
    }
  });
});

test('only the approved public pages receive index and follow metadata', () => {
  for (const pathname of approvedPaths) {
    assert.deepEqual(indexingMetadata(pathname, 'https://osey.app', 'public-guides'), {
      robots: { index: true, follow: true },
      alternates: { canonical: `https://osey.app${pathname}`, languages: languageAlternates(pathname) },
    });
  }
});

test('financial, remaining Academy lessons, search, support and unapproved guide pages remain noindex and nofollow', () => {
  for (const pathname of [
    '/nodes', '/staking', '/dashboard', '/academy/02', '/academy/03', '/academy/04', '/academy/05', '/academy/06', '/academy/07', '/academy/08', '/search', '/support',
    '/share/osey', '/guides/node-basics', '/guides/node-conditions', '/guides/new-guide', '/unknown-page',
    '/academy/bitcoin/unpublished', '/academy/bitcoin/progress', '/academy/bitcoin/resources/private',
  ]) {
    assert.deepEqual(indexingMetadata(pathname, 'https://osey.app', 'public-guides'), {
      robots: { index: false, follow: false },
      alternates: { canonical: `https://osey.app${pathname}`, languages: languageAlternates(pathname) },
    });
  }
});

test('untrusted or noncanonical path inputs never produce a canonical URL or index permission', () => {
  for (const pathname of [
    '', 'about', 'https://evil.test/about', 'https://osey.app/about', '//evil.test/about',
    '/about?source=search', '/about#details', '/guides/../about', '/./about',
    '/guides/%2e%2e/about', '/guides/%70roject-overview', '/guides//wallet-check',
    '/about/', '/about\\details', '/about\n', '/ about', '/%2f%2fevil.test',
  ]) {
    assert.deepEqual(indexingMetadata(pathname, 'https://osey.app', 'public-guides'), {
      robots: { index: false, follow: false },
    }, pathname);
  }
});

test('policy defaults observe the current environment instead of enabling an old build mode', () => {
  withIndexingEnvironment('https://osey.app/', 'public-guides', () => {
    assert.equal(isPublicIndexingEnabled(), true);
    assert.deepEqual(indexablePaths(), approvedPaths);
    assert.deepEqual(indexingMetadata('/'), {
      robots: { index: true, follow: true }, alternates: { canonical: 'https://osey.app/', languages: languageAlternates('/') },
    });
  });
  withIndexingEnvironment('https://preview.workers.dev', 'public-guides', () => {
    assert.equal(isPublicIndexingEnabled(), false);
    assert.deepEqual(indexablePaths(), []);
    assert.deepEqual(indexingMetadata('/'), {
      robots: { index: false, follow: false }, alternates: { canonical: 'https://osey.app/', languages: languageAlternates('/') },
    });
  });
});

test('inactive and preview robots preserve sharing bots without advertising any sitemap', () => {
  for (const [siteUrl, mode] of [
    [undefined, undefined], ['https://osey.app', undefined], ['https://preview.workers.dev', 'public-guides'],
  ]) {
    withIndexingEnvironment(siteUrl, mode, () => {
      assert.deepEqual(robots(), {
        rules: [
          { userAgent: ['kakaotalk-scrap', 'facebookexternalhit', 'Twitterbot'], allow: '/' },
          { userAgent: '*', disallow: '/' },
        ],
      });
    });
  }
});

test('production sitemap contains exactly the approved canonical URLs without invented modification dates', () => {
  withIndexingEnvironment('https://osey.app', 'public-guides', () => {
    const result = sitemap();
    assert.equal(result.length, 266);
    const locales = ['', '/en', '/zh-CN', '/ja', '/es', '/id', '/vi'];
    for (const pathname of approvedPaths) for (const locale of locales) {
      const url = `https://osey.app${locale}${pathname === '/' && locale ? '' : pathname}`;
      const entry = result.find(item => item.url === url);
      assert.ok(entry, url);
      assert.equal(entry.lastModified, undefined);
      assert.deepEqual(entry.alternates?.languages, languageAlternates(pathname));
    }
  });
});

test('inactive and preview sitemap generation cannot leak the production allowlist', () => {
  for (const [siteUrl, mode] of [
    [undefined, undefined], ['https://osey.app', undefined], ['https://preview.workers.dev', 'public-guides'],
    ['https://osey.app:443', 'public-guides'], ['https://osey.app', 'public'],
  ]) {
    withIndexingEnvironment(siteUrl, mode, () => assert.deepEqual(sitemap(), []));
  }
});


test('whole-site noindex also excludes the approved Academy and Bitcoin education paths', () => {
  for (const pathname of approvedPaths.filter(path => path.startsWith('/academy'))) for (const mode of ['disabled', '']) {
    assert.deepEqual(indexingMetadata(pathname, 'https://osey.app', mode).robots, { index: false, follow: false });
  }
});
