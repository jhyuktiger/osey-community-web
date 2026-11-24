import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { replaceStaticOutput } from '../scripts/static-output.ts';

const script = new URL('../scripts/minify-sea-export.mjs', import.meta.url);
async function minifier() {
  assert.ok(existsSync(script), 'The export-only Sea minifier must exist');
  return import(script.href);
}
const source = `/*! @license Fixture MIT: retain this exact legal notice. */
// Ordinary explanatory comment.
import { value } from './vendor/shared.js';
export class PreviewActor { constructor() { this.label = '달빛별모래'; } }
export async function arrival() {
  const { detail } = await import('./lazy.js');
  return { value, detail, label: new PreviewActor().label, name: PreviewActor.name, functionName: arrival.name };
}
`;
async function fixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'osey-sea-export-'));
  const publicDirectory = path.join(root, 'public'), directory = path.join(root, 'export');
  for (const [file, content] of Object.entries({
    'sea/app.js': source,
    'sea/vendor/shared.js': 'export const value = 7;\n',
    'sea/lazy.js': "export const detail = '바닷가';\n",
    'sea/scene.css': '/* Preserve this stylesheet verbatim. */\ncanvas { display: block; }\n',
    'sea/vendor/THREE-LICENSE.txt': 'Fixture MIT license\n',
    'brand/reference.js': '// Unrelated approved public source.\nexport const image = 1;\n',
  })) {
    const target = path.join(publicDirectory, file);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content);
  }
  await fs.cp(publicDirectory, directory, { recursive: true });
  await fs.writeFile(path.join(root, 'package.json'), '{"type":"module"}');
  return { root, publicDirectory, directory };
}

// Catches renamed exports/classes, changed relative or dynamic imports,
// stripped notices, and ASCII escaping that bloats the Korean source.
test('exported Sea modules retain executable imports, public names, Unicode and legal notices', async () => {
  const { minifySeaExport } = await minifier(), f = await fixture();
  try {
    const report = await minifySeaExport(f.directory, { publicDirectory: f.publicDirectory });
    assert.equal(report.files.length, 3);
    const output = await fs.readFile(path.join(f.directory, 'sea/app.js'), 'utf8');
    assert.ok(output.includes('Fixture MIT: retain this exact legal notice.'));
    assert.ok(!output.includes('Ordinary explanatory comment.'));
    assert.ok(output.includes('./vendor/shared.js'));
    assert.ok(output.includes('./lazy.js'));
    assert.ok(output.includes('달빛별모래'));
    const module = await import(pathToFileURL(path.join(f.directory, 'sea/app.js')).href);
    assert.deepEqual(Object.keys(module).sort(), ['PreviewActor', 'arrival']);
    assert.deepEqual(await module.arrival(), { value: 7, detail: '바닷가', label: '달빛별모래', name: 'PreviewActor', functionName: 'arrival' });
    assert.equal(await fs.readFile(path.join(f.publicDirectory, 'sea/app.js'), 'utf8'), source);
    for (const file of ['sea/scene.css', 'sea/vendor/THREE-LICENSE.txt', 'brand/reference.js']) {
      assert.deepEqual(await fs.readFile(path.join(f.directory, file)), await fs.readFile(path.join(f.publicDirectory, file)), file);
    }
    assert.ok((await fs.readdir(path.join(f.directory, 'sea'), { recursive: true })).every(file => !file.endsWith('.map')));
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});

test('the static HTTP byte expectation transforms only Sea JS and keeps every other authored byte', async () => {
  const { deploymentAssetBytes, minifySeaModule } = await minifier();
  const bytes = Buffer.from(source), transformed = Buffer.from(await minifySeaModule(source));
  assert.notDeepEqual(transformed, bytes);
  assert.deepEqual(await deploymentAssetBytes('sea/app.js', bytes, true), transformed);
  assert.deepEqual(await deploymentAssetBytes('sea/vendor/example.js', bytes, true), transformed);
  for (const [file, staticExport] of [['sea/app.js', false], ['brand/reference.js', true], ['sea/scene.css', true], ['sea/private.json', true], ['sea/../brand/reference.js', true]] as const) {
    assert.deepEqual(await deploymentAssetBytes(file, bytes, staticExport), bytes, file);
  }
  await assert.rejects(deploymentAssetBytes('sea/app.js', Buffer.from('export const broken = ;'), true), /transform|expected|syntax/i);
});

test('export verification rejects modified or extra Sea modules rather than exempting their hashes', async () => {
  const { minifySeaExport, verifySeaExport } = await minifier(), f = await fixture();
  try {
    await minifySeaExport(f.directory, { publicDirectory: f.publicDirectory });
    await verifySeaExport(f.directory, { publicDirectory: f.publicDirectory });
    await fs.appendFile(path.join(f.directory, 'sea/app.js'), '\n// stale deployment bytes\n');
    await assert.rejects(verifySeaExport(f.directory, { publicDirectory: f.publicDirectory }), /sea\/app\.js|bytes/i);
    await fs.cp(f.publicDirectory, f.directory, { recursive: true });
    await minifySeaExport(f.directory, { publicDirectory: f.publicDirectory });
    await fs.writeFile(path.join(f.directory, 'sea/unreviewed.js'), 'export const injected = true;');
    await assert.rejects(verifySeaExport(f.directory, { publicDirectory: f.publicDirectory }), /module|path|file/i);
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});

test('an invalid Sea module cannot replace the previous complete static output', async () => {
  const { minifySeaExport } = await minifier(), f = await fixture();
  try {
    await fs.mkdir(path.join(f.root, 'out'));
    await fs.writeFile(path.join(f.root, 'out/index.html'), 'last good output');
    await fs.writeFile(path.join(f.publicDirectory, 'sea/lazy.js'), 'export const broken = ;');
    await fs.copyFile(path.join(f.publicDirectory, 'sea/lazy.js'), path.join(f.directory, 'sea/lazy.js'));
    await assert.rejects(replaceStaticOutput(f.root, f.directory, pending => minifySeaExport(pending, { publicDirectory: f.publicDirectory })), /transform|expected|syntax/i);
    assert.equal(await fs.readFile(path.join(f.root, 'out/index.html'), 'utf8'), 'last good output');
    assert.deepEqual((await fs.readdir(f.root)).filter(file => file.startsWith('out-')), []);
    assert.equal(await fs.readFile(path.join(f.publicDirectory, 'sea/app.js'), 'utf8'), source);
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});

test('unexpected valid pending Sea code fails before replacing the previous output', async () => {
  const { minifySeaExport } = await minifier(), f = await fixture();
  try {
    await fs.mkdir(path.join(f.root, 'out'));
    await fs.writeFile(path.join(f.root, 'out/index.html'), 'last reviewed output');
    await fs.writeFile(path.join(f.directory, 'sea/lazy.js'), "export const detail = 'unreviewed pending change';\n");
    await assert.rejects(replaceStaticOutput(f.root, f.directory, pending => minifySeaExport(pending, { publicDirectory: f.publicDirectory })), /source|authored|mismatch/i);
    assert.equal(await fs.readFile(path.join(f.root, 'out/index.html'), 'utf8'), 'last reviewed output');
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});

test('the export transform refuses authored source or a symlink into it', async () => {
  const { minifySeaExport } = await minifier(), f = await fixture();
  try {
    await assert.rejects(minifySeaExport(f.publicDirectory, { publicDirectory: f.publicDirectory }), /source|authored|public/i);
    const target = path.join(f.directory, 'sea/app.js');
    await fs.unlink(target);
    await fs.symlink(path.join(f.publicDirectory, 'sea/app.js'), target);
    await assert.rejects(minifySeaExport(f.directory, { publicDirectory: f.publicDirectory }), /symlink/i);
    assert.equal(await fs.readFile(path.join(f.publicDirectory, 'sea/app.js'), 'utf8'), source);
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});
