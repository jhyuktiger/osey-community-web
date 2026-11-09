import path from 'node:path';
import { stripLocale } from '../src/i18n/locales.ts';
import { indexingMetadata, isPublicIndexingEnabled } from '../src/lib/indexing-policy.ts';

export function createStaticHeaders(baseHeaders, files, siteUrl = '', mode = '') {
  // This helper uses explicit build configuration. Omitted arguments must not
  // activate the environment defaults of the shared indexing-policy functions.
  if (!isPublicIndexingEnabled(siteUrl, mode)) return baseHeaders;
  const blocked = '  X-Robots-Tag: noindex, nofollow\n';
  if (!baseHeaders.includes(blocked)) throw new Error('Expected the default preview indexing header before preparing public routes');
  let headers = baseHeaders.replace(blocked, '');
  const rules = new Map();
  for (const file of files.filter(file => file.endsWith('.html')).sort()) {
    const route = file === 'index.html' ? '/' : '/' + file.slice(0, -5).split(path.sep).join('/');
    const allowed = indexingMetadata(stripLocale(route), siteUrl, mode).robots.index;
    const rule = route.replace(/^\/(?:en|zh-CN|ja|es|id|vi)(?=\/)/, '/:language');
    if (rules.has(rule) && rules.get(rule) !== allowed) throw new Error(`Conflicting locale headers: ${rule}`);
    rules.set(rule, allowed);
    // Static directory documents are served at their parent by the existing
    // drop-trailing-slash asset policy (game/index.html becomes /game).
    if (route.endsWith('/index')) {
      const canonical = route.slice(0, -6) || '/';
      const canonicalAllowed = indexingMetadata(stripLocale(canonical), siteUrl, mode).robots.index;
      if (rules.has(canonical) && rules.get(canonical) !== canonicalAllowed) throw new Error(`Conflicting directory headers: ${canonical}`);
      rules.set(canonical, canonicalAllowed);
    }
  }
  // Approved pages already declare index/follow in their exact HTML metadata and
  // sitemap. Only excluded routes need a response-level restriction. Never use
  // a course-wide index wildcard: a future unapproved lesson must stay excluded.
  for (const [route, allowed] of rules) if (!allowed) headers += `\n${route}\n  X-Robots-Tag: noindex, nofollow\n`;
  headers += '\n/sources/*\n  X-Robots-Tag: noindex, nofollow\n\n/brand/*\n  X-Robots-Tag: noindex, nofollow\n\n/*.txt\n  X-Robots-Tag: noindex, nofollow\n';
  if (parseStaticHeaderRules(headers).length > 100) throw new Error('Cloudflare header rule limit exceeded');
  return headers;
}

export function parseStaticHeaderRules(text) {
  const rules = [];
  let current;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      current = { pattern: line.trim(), headers: [] };
      rules.push(current);
      continue;
    }
    const removal = line.trim().match(/^!\s*([^:\s]+)$/);
    if (removal) {
      if (!current) throw new Error(`Unsupported static header line: ${line}`);
      current.headers.push([removal[1].toLowerCase(), null]);
      continue;
    }
    const header = line.trim().match(/^([^:\s]+):\s*(.*)$/);
    if (!current || !header) throw new Error(`Unsupported static header line: ${line}`);
    current.headers.push([header[1].toLowerCase(), header[2]]);
  }
  return rules;
}

function matchesPath(pattern, pathname) {
  // Our emitted rules use exact paths, single-segment locale placeholders and
  // one splat. Cloudflare combines headers from every matching rule.
  const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let expression = '', offset = 0;
  for (const token of pattern.matchAll(/\*|:[A-Za-z]\w*/g)) {
    expression += escape(pattern.slice(offset, token.index));
    expression += token[0] === '*' ? '.*' : '[^/]+';
    offset = token.index + token[0].length;
  }
  return new RegExp(`^${expression + escape(pattern.slice(offset))}$`).test(pathname);
}

/** Resolve our emitted _headers using Cloudflare's cumulative matching rules. */
export function staticHeaderValue(headers, pathname, name) {
  const key = name.toLowerCase();
  let values = [];
  for (const rule of parseStaticHeaderRules(headers).filter(rule => matchesPath(rule.pattern, pathname))) {
    // Cloudflare removes before adding within each matching rule, regardless
    // of line order. A reset must not leave a second max-age on hashed chunks.
    if (rule.headers.some(([name, value]) => name === key && value === null)) values = [];
    values.push(...rule.headers.filter(([name, value]) => name === key && value !== null).map(([, value]) => value));
  }
  return values.length ? values.join(', ') : null;
}
