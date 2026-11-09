import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { applyDeploymentPrune, planDeploymentPrune } from './deployment-retention.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
if (args.length === 0) {
  // Redirect this JSON into a private file, inspect it, then pass that same file
  // to --apply. Computing a fresh plan alone never grants deletion permission.
  console.log(JSON.stringify(await planDeploymentPrune(root), null, 2));
} else if (args.length === 2 && args[0] === '--apply') {
  const plan = JSON.parse(await fs.readFile(args[1], 'utf8'));
  const result = await applyDeploymentPrune(root, plan);
  console.log(JSON.stringify({ removed: result.removed, count: result.removed.length }, null, 2));
} else {
  throw new Error('Usage: prune-deploy-artifacts.ts [--apply <reviewed-dry-run-plan.json>]');
}
