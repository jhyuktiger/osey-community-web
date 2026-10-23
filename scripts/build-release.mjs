import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const env = { ...process.env, SITE_URL: 'https://osey.app', SITE_INDEXING: 'public-guides' };
for (const script of ['test:content', 'test', 'typecheck', 'build:static']) {
  console.log(`Release check: npm run ${script}`);
  await new Promise((resolve, reject) => {
    const child = spawn('npm', ['run', script], { cwd: root, env, stdio: 'inherit' });
    child.once('error', reject);
    child.once('exit', code => code === 0 ? resolve() : reject(new Error(`${script} exited with ${code}`)));
  });
}
console.log('Release build verified in out/. No deployment was performed.');
