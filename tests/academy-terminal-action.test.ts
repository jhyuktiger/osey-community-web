import { loadDocumentLink } from './helpers/document-link.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { lessons } from '../src/data/academy.ts';
import * as videos from '../src/lib/academy-videos.ts';
import * as academyTime from '../src/lib/academy-time.ts';
import * as returns from '../src/lib/academy-return.ts';
import * as topics from '../src/i18n/topic-learning.ts';
import * as prefetch from '../src/lib/intent-prefetch.ts';
import { translateSource } from '../scripts/localize-source.mjs';
import type { SiteLocale } from '../src/i18n/locales.ts';

const require = createRequire(import.meta.url);
type Props = { id: string; placement?: 'player' | 'footer' };

async function navigation(locale: SiteLocale = 'ko', publications = lessons) {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'));
  const load = (name: string): Record<string, unknown> => {
    const file = name === 'academy-time-labels' ? `src/i18n/${name}.tsx` : `src/components/${name}.tsx`;
    const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    // Exercise the generated navigation's real locale transform. Its unchanged
    // lesson-link child uses the real Korean return helpers for continuity tests.
    const translated = name === 'academy-video-navigation' ? translateSource(source, { locale, file, dictionary }) : source;
    const { code } = transformSync(translated, {
      filename: file,
      jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
      module: { type: 'commonjs' },
    });
    const module = { exports: {} as Record<string, unknown> };
    vm.runInNewContext(code, { module, exports: module.exports, require: (id: string) => {
      if (id === '@/i18n/document-link') return loadDocumentLink();
      if (id.endsWith('.css')) return {};
      if (id === '@/data/academy') return { lessons: publications };
      if (id === '@/lib/academy-videos') return videos;
      if (id === '@/i18n/academy-time-labels') return load('academy-time-labels');
      if (id === '../lib/academy-time') return academyTime;
      if (id === '@/lib/academy-return') return returns;
      if (id === '@/i18n/topic-learning') return topics;
      if (id === '@/lib/intent-prefetch') return prefetch;
      if (id === './academy-lesson-link') return load('academy-lesson-link');
      if (id === './intent-link') return load('intent-link');
      // Supply only the router context; render the real Link and lesson link.
      if (id === 'next/navigation') return {
        usePathname: () => '/academy/08',
        useSearchParams: () => new URLSearchParams('from=%2Facademy%3Fq%3Dvision&learning=overview'),
      };
      return require(id);
    } });
    return module.exports;
  };
  return load('academy-video-navigation').AcademyVideoNavigation as ComponentType<Props>;
}

// Removing the visible action, changing its destination, or restricting it to
// one placement must fail while retaining the previous/list/summary routes.
test('final publication renders a visible checklist action in player and footer, preserving existing destinations', async () => {
  const Navigation = await navigation();
  for (const placement of ['player', 'footer'] as const) {
    const html = renderToStaticMarkup(createElement(Navigation, { id: '08', placement }));
    assert.match(html, /<a\b[^>]*href="\/start#participation-checklist"[^>]*><span>참여 전 확인 목록<\/span>/);
    assert.match(html, /href="\/academy#academy-published-videos-title"/);
    assert.match(html, /href="#lesson-summary"/);
    assert.match(html, /href="\/academy\/07\?from=%2Facademy%3Fq%3Dvision#video-07"/);
    assert.match(html, new RegExp(`data-${placement === 'player' ? '' : 'footer-'}video-navigation="08"`));
  }
});

test('earlier publications including the same-guide supplement retain next-video links without terminal actions', async () => {
  const Navigation = await navigation();
  for (const [id, destination] of [['01', '/academy/05?from=%2Facademy%3Fq%3Dvision#video-02'], ['06', '/academy/06?from=%2Facademy%3Fq%3Dvision#video-05-1'], ['06-1', '/academy/02?from=%2Facademy%3Fq%3Dvision#video-06'], ['07', '/academy/08?from=%2Facademy%3Fq%3Dvision#video-08']]) {
    for (const placement of ['player', 'footer'] as const) {
      const html = renderToStaticMarkup(createElement(Navigation, { id, placement }));
      assert.ok(html.includes(`href="${destination}"`), html);
      assert.doesNotMatch(html, /participation-checklist|data-video-terminal/);
    }
  }
  assert.equal(renderToStaticMarkup(createElement(Navigation, { id: 'unknown' })), '');
});

test('terminal status follows publication metadata when an earlier guide becomes the last published video', async () => {
  const Navigation = await navigation('ko', lessons.filter(lesson => lesson.id !== '08'));
  const html = renderToStaticMarkup(createElement(Navigation, { id: '07' }));
  assert.match(html, /href="\/start#participation-checklist"/);
});

test('all generated language variants use the existing visible checklist label and localized destination', async () => {
  for (const [locale, label] of [
    ['ko', '참여 전 확인 목록'], ['en', 'Before you participate: a checklist'],
    ['zh-CN', '参与前核对清单'], ['ja', '参加前の確認リスト'],
    ['es', 'Antes de participar: lista de verificación'],
    ['id', 'Daftar periksa sebelum berpartisipasi'], ['vi', 'Danh sách kiểm tra trước khi tham gia'],
  ] as const) {
    const Navigation = await navigation(locale);
    for (const placement of ['player', 'footer'] as const) {
      const html = renderToStaticMarkup(createElement(Navigation, { id: '08', placement }));
      const prefix = locale === 'ko' ? '' : `/${locale}`;
      assert.ok(html.includes(`href="${prefix}/start#participation-checklist"`), `${locale}: missing checklist destination`);
      assert.ok(html.includes(`<span>${label}</span>`), `${locale}: missing visible label`);
      assert.ok(html.includes(`href="${prefix}/academy#academy-published-videos-title"`));
      assert.ok(html.includes('href="#lesson-summary"'));
    }
  }
});
