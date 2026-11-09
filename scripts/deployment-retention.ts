import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

const previewName = /^odyssey-preview-[A-Za-z0-9]{6}$/;
const lockName = '.deployment-build.lock';
const stateName = '.deployment-state.json';
const sourceFiles = ['THIRD_PARTY_NOTICES.md', 'next.config.ts', 'tsconfig.json', 'next-env.d.ts', 'package-lock.json', 'package.json'];
const sourceTrees = ['src', 'public', 'licenses'];
const topLevelNames = new Set([...sourceFiles, ...sourceTrees, 'DEPLOYMENT_MANIFEST.json', '.next', 'out', 'node_modules']);
// Reviewed published snapshot and two immediate rollback candidates, 2026-11-09.
// Keep these explicit pins until their replacement publication is verified.
export const protectedDeployments = ['odyssey-preview-vqVrdK', 'odyssey-preview-bIThBH', 'odyssey-preview-w10q2O'];

export type DeploymentLock = { root: string; token: string };
const activeLocks = new WeakSet<DeploymentLock>();
type Snapshot = { name: string; createdAt: string; bytes: number; identity: string; manifestHash: string; treeHash: string };
type Ignored = { name: string; reason: string };
export type PrunePlan = {
  format: 1; root: string; keep: number; protect: string[]; current: string | null;
  retained: Snapshot[]; ignored: Ignored[]; remove: Snapshot[]; planId: string;
};
type Options = { keep?: number; protect?: string[]; lock?: DeploymentLock };
function hash(value: string) { return createHash('sha256').update(value).digest('hex'); }
function errorCode(error: unknown) { return (error as NodeJS.ErrnoException).code; }
async function exists(file: string) { try { return await fs.lstat(file); } catch (error) { if (errorCode(error) === 'ENOENT') return null; throw error; } }
function validLock(lock: DeploymentLock | undefined, root: string): lock is DeploymentLock {
  return !!lock && activeLocks.has(lock) && lock.root === root;
}
async function realDirectory(directory: string) {
  const info = await fs.lstat(directory);
  if (!info.isDirectory() || info.isSymbolicLink()) throw new Error(`Expected a real directory, never a symlink: ${directory}`);
  return fs.realpath(directory);
}
async function artifactRoot(projectRoot: string) {
  const project = await realDirectory(projectRoot);
  const root = path.join(project, 'deploy-artifacts');
  if (!(await exists(root))) return { project, root, present: false };
  if (await realDirectory(root) !== root) throw new Error('Artifact root must be directly inside the project');
  return { project, root, present: true };
}
async function assertUnlocked(root: string, lock?: DeploymentLock) {
  if (!validLock(lock, root) && await exists(path.join(root, lockName))) {
    throw new Error(`Deployment build/cleanup lock exists: ${path.join(root, lockName)}. Inspect its owner before manually recovering an abandoned lock.`);
  }
}

/** One lock covers source packaging, the entire isolated build, output swap and pruning. */
export async function withDeploymentLock<T>(outputRoot: string, operation: (lock: DeploymentLock) => Promise<T>) {
  await fs.mkdir(outputRoot, { recursive: true });
  const root = await realDirectory(outputRoot);
  const directory = path.join(root, lockName);
  try { await fs.mkdir(directory); }
  catch (error) { if (errorCode(error) === 'EEXIST') throw new Error(`Deployment build/cleanup lock exists: ${directory}`); throw error; }
  const lock = { root, token: randomUUID() };
  try {
    await fs.writeFile(path.join(directory, 'owner.json'), JSON.stringify({ token: lock.token, pid: process.pid, createdAt: new Date().toISOString() }) + '\n', { flag: 'wx', mode: 0o600 });
    activeLocks.add(lock);
    return await operation(lock);
  } finally {
    activeLocks.delete(lock);
    // Remove only our owner file; unknown contents make rmdir fail closed.
    const owner = await fs.readFile(path.join(directory, 'owner.json'), 'utf8').catch(() => '');
    if (owner && JSON.parse(owner).token === lock.token) {
      await fs.unlink(path.join(directory, 'owner.json'));
      await fs.rmdir(directory);
    }
  }
}

export function assertDeploymentLock(lock: DeploymentLock | undefined, root: string) {
  if (!validLock(lock, root)) throw new Error('A held deployment lock is required');
}

async function readCurrent(root: string): Promise<string | null> {
  const file = path.join(root, stateName);
  const info = await exists(file);
  if (!info) return null;
  if (!info.isFile() || info.isSymbolicLink() || info.size > 1024) throw new Error('Invalid deployment state; refusing cleanup');
  const state = JSON.parse(await fs.readFile(file, 'utf8'));
  if (!state || state.format !== 1 || typeof state.current !== 'string' || !previewName.test(state.current)) throw new Error('Invalid deployment state; refusing cleanup');
  return state.current;
}

export async function recordCurrentDeployment(projectRoot: string, directory: string, lock: DeploymentLock) {
  const { root } = await artifactRoot(projectRoot);
  assertDeploymentLock(lock, root);
  const current = await realDirectory(directory);
  if (path.dirname(current) !== root || !previewName.test(path.basename(current))) throw new Error('Current deployment must be a direct generated snapshot');
  const pending = path.join(root, `.deployment-state-${lock.token}.json`);
  try {
    await fs.writeFile(pending, JSON.stringify({ format: 1, current: path.basename(directory) }) + '\n', { flag: 'wx', mode: 0o600 });
    await fs.rename(pending, path.join(root, stateName));
  } finally { await fs.rm(pending, { force: true }); }
}

function validateManifest(value: unknown): value is { format: 1; runtime: string; createdAt: string; files: Record<string, string> } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const manifest = value as Record<string, unknown>;
  if (Object.keys(manifest).sort().join(',') !== 'createdAt,files,format,runtime' || manifest.format !== 1 || manifest.runtime !== 'Node.js') return false;
  if (typeof manifest.createdAt !== 'string' || !Number.isFinite(Date.parse(manifest.createdAt)) || new Date(manifest.createdAt).toISOString() !== manifest.createdAt) return false;
  if (!manifest.files || typeof manifest.files !== 'object' || Array.isArray(manifest.files)) return false;
  const entries = Object.entries(manifest.files);
  if (!sourceFiles.every(name => entries.some(([file]) => file === name)) || !sourceTrees.every(tree => entries.some(([file]) => file.startsWith(`${tree}/`)))) return false;
  return entries.every(([file, digest]) => {
    const parts = file.split('/');
    return file.length > 0 && !file.includes('\\') && parts.every(part => part && part !== '.' && part !== '..' && part !== '.git' && !/^(\.env|\.dev\.vars)/i.test(part))
      && (sourceFiles.includes(file) || sourceTrees.includes(parts[0]) && parts.length > 1)
      && !/\.(pem|key)$/i.test(file) && typeof digest === 'string' && /^[a-f0-9]{64}$/.test(digest);
  });
}

async function inspectSnapshot(project: string, root: string, name: string): Promise<Snapshot> {
  if (!previewName.test(name)) throw new Error('not a generated preview basename');
  const directory = path.join(root, name);
  const info = await fs.lstat(directory);
  if (!info.isDirectory() || info.isSymbolicLink() || await fs.realpath(directory) !== directory) throw new Error('not a contained real directory');
  const entries = await fs.readdir(directory);
  if (entries.some(entry => !topLevelNames.has(entry))) throw new Error('unknown top-level content or worktree');
  const manifestFile = path.join(directory, 'DEPLOYMENT_MANIFEST.json');
  const manifestInfo = await fs.lstat(manifestFile);
  if (!manifestInfo.isFile() || manifestInfo.isSymbolicLink() || manifestInfo.size > 2_000_000) throw new Error('invalid manifest file');
  const manifestBytes = await fs.readFile(manifestFile, 'utf8');
  const manifest: unknown = JSON.parse(manifestBytes);
  if (!validateManifest(manifest)) throw new Error('invalid generated manifest schema');
  // Localization relocates app routes and emits locale copies after the
  // packaging manifest is written. Permit only those deterministic paths.
  const locales = ['en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
  const sourcePaths = new Set(Object.keys(manifest.files));
  for (const file of Object.keys(manifest.files)) {
    if (file.startsWith('src/app/') && !['src/app/robots.ts', 'src/app/sitemap.ts'].includes(file)) {
      sourcePaths.add(file.replace('src/app/', 'src/app/(ko)/'));
      for (const locale of locales) sourcePaths.add(file.replace('src/app/', `src/app/(${locale})/${locale}/`));
    } else if (file.startsWith('src/') && !file.startsWith('src/i18n/') && !file.startsWith('src/app/')) {
      for (const locale of locales) sourcePaths.add(file.replace('src/', `src/localized/${locale}/`));
    }
  }
  sourcePaths.add('src/app/global-not-found.tsx');
  const sourceDirectories = new Set<string>();
  for (const file of sourcePaths) {
    let directory = path.posix.dirname(file);
    while (directory !== '.') { sourceDirectories.add(directory); directory = path.posix.dirname(directory); }
  }
  const presentFiles = new Set<string>();
  const metadata: string[] = [];
  let bytes = 0;
  async function visit(relative: string): Promise<void> {
    const file = path.join(directory, relative);
    const stat = await fs.lstat(file);
    const basename = path.basename(relative);
    const portable = relative.split(path.sep).join('/');
    if (sourceTrees.includes(portable.split('/')[0]) && !(stat.isDirectory() ? sourceDirectories : sourcePaths).has(portable)) throw new Error('unrecognized content in a source snapshot');
    if (basename === '.git' || /^(?:user[-_]?uploads?|uploads)$/i.test(basename)) throw new Error('worktree or user uploads present');
    if (stat.isSymbolicLink()) {
      // Never stat/readdir through this link, including when computing sizes.
      const target = await fs.readlink(file);
      const targetPath = path.resolve(path.dirname(file), target);
      if (relative !== 'node_modules' || path.basename(targetPath) !== 'node_modules' || await fs.realpath(path.dirname(targetPath)) !== project) throw new Error('unexpected symlink');
      metadata.push(JSON.stringify([relative, 'symlink', target, stat.ino]));
    } else if (stat.isDirectory()) {
      if (relative === 'node_modules') throw new Error('unexpected installed dependency tree');
      metadata.push(JSON.stringify([relative, 'directory', stat.ino]));
      await Promise.all((await fs.readdir(file)).sort().map(entry => visit(path.join(relative, entry))));
    } else if (stat.isFile()) {
      presentFiles.add(portable);
      bytes += stat.size;
      metadata.push(JSON.stringify([relative, 'file', stat.size, stat.mtimeMs, stat.ctimeMs, stat.ino]));
    } else throw new Error('unsupported filesystem entry');
  }
  await Promise.all(entries.sort().map(visit));
  if (Object.keys(manifest.files).some(file => !presentFiles.has(file) && !(file.startsWith('src/app/') && presentFiles.has(file.replace('src/app/', 'src/app/(ko)/'))))) throw new Error('manifest source file missing');
  return { name, createdAt: manifest.createdAt, bytes, identity: `${info.dev}:${info.ino}`, manifestHash: hash(manifestBytes), treeHash: hash(metadata.sort().join('\n')) };
}

function planDigest(plan: Omit<PrunePlan, 'planId'>) { return hash(JSON.stringify(plan)); }

/** Read-only: unknown entries and invalid snapshots are reported and preserved. */
export async function planDeploymentPrune(projectRoot: string, options: Options = {}): Promise<PrunePlan> {
  const { project, root, present } = await artifactRoot(projectRoot);
  const keep = options.keep ?? 5;
  if (!Number.isInteger(keep) || keep < 0) throw new Error('Retention keep must be a nonnegative integer');
  const protect = [...new Set([...protectedDeployments, ...(options.protect ?? [])])].sort();
  if (protect.some(name => !previewName.test(name))) throw new Error('Protected deployment names must be generated preview basenames');
  await assertUnlocked(root, options.lock);
  const current = present ? await readCurrent(root) : null;
  const snapshots: Snapshot[] = [];
  const ignored: Ignored[] = [];
  for (const name of present ? (await fs.readdir(root)).sort() : []) {
    if (name === stateName || name === lockName && validLock(options.lock, root)) continue;
    try { snapshots.push(await inspectSnapshot(project, root, name)); }
    catch (error) { ignored.push({ name, reason: (error as Error).message }); }
  }
  const newest = [...snapshots].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.name.localeCompare(b.name)).slice(0, keep).map(item => item.name);
  const retainedNames = new Set([...newest, ...protect, ...(current ? [current] : [])]);
  const plan: Omit<PrunePlan, 'planId'> = {
    format: 1, root, keep, protect, current,
    retained: snapshots.filter(item => retainedNames.has(item.name)), ignored,
    remove: snapshots.filter(item => !retainedNames.has(item.name)),
  };
  return { ...plan, planId: planDigest(plan) };
}

/** Apply only a reviewed plan. Reinspect everything under the builder's lock. */
export async function applyDeploymentPrune(projectRoot: string, approved: PrunePlan, options: { lock?: DeploymentLock } = {}): Promise<{ removed: string[] }> {
  const { root } = await artifactRoot(projectRoot);
  const { planId, ...body } = approved;
  if (approved.format !== 1 || approved.root !== root || typeof planId !== 'string' || planDigest(body) !== planId || !Array.isArray(approved.remove) || approved.remove.some(item => !previewName.test(item.name))) throw new Error('Invalid reviewed prune plan');
  const run = async (lock: DeploymentLock) => {
    const fresh = await planDeploymentPrune(projectRoot, { keep: approved.keep, protect: approved.protect, lock });
    // Completed removals may be absent on retries, but no new/changed deletion
    // candidate, retained snapshot, unknown entry or current output is accepted.
    const approvedNames = new Set(approved.remove.map(item => item.name));
    const remaining = [];
    for (const item of approved.remove) if (await exists(path.join(root, item.name))) remaining.push(item);
    const { planId: _expectedId, ...expected } = { ...approved, remove: remaining };
    if (fresh.planId !== planDigest(expected) || fresh.remove.some(item => !approvedNames.has(item.name))) throw new Error('Deployment artifacts changed; reviewed plan is stale. Run a new dry-run.');
    const removed: string[] = [];
    for (const item of fresh.remove) {
      // fs.rm unlinks node_modules itself; it never traverses that symlink.
      await fs.rm(path.join(root, item.name), { recursive: true, force: false });
      removed.push(item.name);
    }
    return { removed };
  };
  if (validLock(options.lock, root)) return run(options.lock);
  return withDeploymentLock(root, run);
}
