import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { lessons } from '../src/data/academy.ts';
import guides from '../src/data/guides.json' with { type: 'json' };
import durationSources from '../assets/content/academy-video-duration-sources.json' with { type: 'json' };
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import { resolveInquiryContext } from '../src/lib/inquiry-context.ts';
import { usageVideoIds } from '../src/i18n/usage-events.ts';
import { ga4VideoCatalog } from '../src/i18n/ga4-config.ts';
import { validateAcademyPublication, renderAcademyInventory, checkAcademyInventory, replaceAcademyInventory } from './lib/academy-publication.ts';

const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log('Usage: npm run test:content [-- --write]\nDefault: offline, read-only publication and README inventory check.\n--write: after metadata passes, update only the marked README inventory block.');
  process.exit(0);
}
if (args.some(arg => arg !== '--write') || args.length > 1) throw new Error('Only an optional --write argument is supported.');
const root = new URL('../', import.meta.url);
const published = getPublishedVideos(lessons);
const dictionaries = Object.fromEntries(await Promise.all(['en', 'zh-CN', 'ja', 'es', 'id', 'vi'].map(async locale => [locale, JSON.parse(await fs.readFile(new URL(`src/i18n/messages/${locale}.json`, root), 'utf8'))])));
const errors = validateAcademyPublication({
  lessons, guideIds: guides.map(guide => guide.id), usageVideoIds: [...usageVideoIds], ga4VideoCatalog,
  inquiries: Object.fromEntries(published.map(video => [video.key, resolveInquiryContext(`video-${video.key}`)])),
  durationSources, dictionaries,
});
if (errors.length) {
  for (const error of errors) console.error(`FAIL publication: ${error}`);
  process.exitCode = 1;
} else {
  const readmePath = new URL('README.md', root);
  const readme = await fs.readFile(readmePath, 'utf8');
  const inventory = renderAcademyInventory(lessons);
  const mismatch = checkAcademyInventory(readme, inventory);
  if (args.includes('--write')) {
    if (mismatch) {
      await fs.writeFile(readmePath, replaceAcademyInventory(readme, inventory));
      console.log(`Updated marked Academy inventory in ${fileURLToPath(readmePath)}.`);
    } else console.log('Academy inventory is already current; no file changed.');
  } else if (mismatch) {
    console.error(`FAIL publication: ${mismatch}`);
    process.exitCode = 1;
  }
  if (!process.exitCode) console.log(`PASS publication: ${lessons.length} stable reading guides, ${published.length} public videos, ${Object.keys(dictionaries).length} dictionaries, inquiry/usage/GA4 references, retained duration sources and current README inventory. No network or deployment performed.`);
}
