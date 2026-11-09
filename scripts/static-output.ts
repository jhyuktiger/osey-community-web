import fs from 'node:fs/promises';
import path from 'node:path';

/** Caller holds the deployment lock. A failed copy/header edit leaves out intact. */
export async function replaceStaticOutput(root: string, source: string, prepare?: (pending: string) => Promise<void>) {
  const output = path.join(root, 'out');
  const pending = await fs.mkdtemp(path.join(root, 'out-pending-'));
  let previous: string | undefined;
  let promoted = false;
  try {
    await fs.cp(source, pending, { recursive: true, dereference: false });
    if (prepare) await prepare(pending);
    const prior = await fs.lstat(output).catch((error: NodeJS.ErrnoException) => { if (error.code === 'ENOENT') return null; throw error; });
    if (prior) {
      if (!prior.isDirectory() || prior.isSymbolicLink()) throw new Error('Existing out must be a real directory');
      previous = await fs.mkdtemp(path.join(root, 'out-previous-'));
      await fs.rmdir(previous);
      await fs.rename(output, previous);
    }
    try { await fs.rename(pending, output); promoted = true; }
    catch (error) {
      if (previous) { await fs.rename(previous, output); previous = undefined; }
      throw error;
    }
  } finally {
    await fs.rm(pending, { recursive: true, force: true });
    if (promoted && previous) await fs.rm(previous, { recursive: true, force: true });
  }
}
