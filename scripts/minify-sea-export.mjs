import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';

const authoredPublic = fileURLToPath(new URL('../public', import.meta.url));

/** No bundling, URL rewriting, property mangling, source maps or sidecar files. */
export async function minifySeaModule(source) {
  const { code } = await transform(source, {
    minify: true, keepNames: true, format: 'esm', target: 'es2022',
    charset: 'utf8', legalComments: 'eof', logLevel: 'silent',
  });
  return code;
}

/** The HTTP verifier uses the same transform rather than exempting Sea hashes. */
export async function deploymentAssetBytes(file, source, staticExport = false) {
  const segments = file.split('/');
  const seaModule = segments[0] === 'sea' && file.endsWith('.js') && segments.every(segment => segment && segment !== '.' && segment !== '..' && !segment.includes('\\'));
  return staticExport && seaModule ? Buffer.from(await minifySeaModule(source.toString('utf8'))) : source;
}

async function moduleFiles(directory) {
  const files = [];
  async function visit(relative) {
    for (const entry of await fs.readdir(path.join(directory, relative), { withFileTypes: true })) {
      const file = path.join(relative, entry.name);
      assert.ok(!entry.isSymbolicLink(), 'Sea export cannot follow a symlink: ' + file);
      if (entry.isDirectory()) await visit(file);
      else if (entry.isFile() && file.endsWith('.js')) files.push(file.split(path.sep).join('/'));
    }
  }
  await visit('sea');
  return files.sort();
}

async function exportFiles(directory, publicDirectory) {
  const [target, source] = await Promise.all([fs.realpath(directory), fs.realpath(publicDirectory)]);
  const relative = path.relative(source, target);
  assert.ok(relative && (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)), 'Never transform authored public source');
  const [files, originals] = await Promise.all([moduleFiles(target), moduleFiles(source)]);
  assert.deepEqual(files, originals, 'Exported Sea module paths must match authored files');
  return files;
}

/** Caller supplies the pending static output; promotion remains atomic. */
export async function minifySeaExport(directory, { publicDirectory = authoredPublic } = {}) {
  const files = await exportFiles(directory, publicDirectory), report = [];
  for (const file of files) {
    const target = path.join(directory, file), source = await fs.readFile(target);
    assert.ok(source.equals(await fs.readFile(path.join(publicDirectory, file))), 'Pending Sea source bytes mismatch: ' + file);
    const output = await deploymentAssetBytes(file, source, true);
    await fs.writeFile(target, output);
    report.push({ file, sourceBytes: source.length, outputBytes: output.length });
  }
  return { files: report, sourceBytes: report.reduce((sum, file) => sum + file.sourceBytes, 0), outputBytes: report.reduce((sum, file) => sum + file.outputBytes, 0) };
}

export async function verifySeaExport(directory, { publicDirectory = authoredPublic } = {}) {
  const files = await exportFiles(directory, publicDirectory);
  for (const file of files) {
    const expected = await deploymentAssetBytes(file, await fs.readFile(path.join(publicDirectory, file)), true);
    assert.ok((await fs.readFile(path.join(directory, file))).equals(expected), 'Reviewed Sea export bytes: ' + file);
  }
  return { files };
}
