# Local deployment snapshot retention

`deploy-artifacts/` contains generated source/build copies. These copies are not the hosted site's storage. Local retention keeps the five newest valid copies by manifest timestamp, the snapshot that last produced `out/`, and explicit rollback pins in `scripts/deployment-retention.ts`. The initial pins are `odyssey-preview-vqVrdK`, `odyssey-preview-bIThBH` and `odyssey-preview-w10q2O`; remove a pin only after verifying its replacement publication and deciding it is no longer needed for rollback.

Inspect a read-only plan before the first cleanup:

```sh
node --experimental-strip-types scripts/prune-deploy-artifacts.ts > /private/tmp/osey-artifact-prune.json
```

Review the JSON's `retained`, `ignored` and `remove` arrays, the absolute `root`, and the estimated sum of `remove[].bytes`. The byte count measures file lengths without traversing `node_modules`; filesystem allocation, compression and sharing can make reclaimed disk space differ. Save the reviewed plan outside the artifact directory. Apply that same plan with:

```sh
node --experimental-strip-types scripts/prune-deploy-artifacts.ts --apply /private/tmp/osey-artifact-prune.json
```

Application acquires the builder's lock and rescans the directory. A changed tree, manifest, current-output pointer or retention set invalidates the plan. A completed plan can be applied again without deleting anything else. Cleanup interrupted partway through a directory can leave an invalid snapshot; it is preserved for manual inspection rather than automatically forced through.

Only direct real directories named `odyssey-preview-` followed by six letters/digits qualify. They must contain the generated format-1 Node.js manifest, expected source paths (including known generated locale paths), and only recognized top-level source/build entries. Unknown directories, malformed manifests, `.git` worktrees, upload directories, unexpected files in copied source trees and unexpected symlinks are preserved. The one allowed link is the direct `node_modules` link back to this project's dependency directory; traversal, sizing and deletion never follow it. Authored `src/`, `public/`, `assets/`, backups and private reports are outside the cleanup root.

`package:deploy` and `build:static` apply this bounded retention under the same lock. A failed static build retains the previous `out/` and the newest failed snapshot for diagnostics. Static assets and headers are prepared in a uniquely named pending directory before swapping `out/`; a failed promotion restores the previous output. Root `.next/` is not modified by this flow.

The lock is `deploy-artifacts/.deployment-build.lock/owner.json` and records the local PID, creation time and a unique owner token. Concurrent package/build/prune attempts fail closed. A crash can leave a lock or uniquely named `out-pending-*`/`out-previous-*` directories; they are never automatically treated as stale or deleted. Inspect the recorded owner and running process, confirm no build/cleanup is active, and recover manually. During migration, stop any older build process that predates this lock before applying the first cleanup. No local retention command deploys or changes remote hosting.

Focused verification:

```sh
node --experimental-strip-types --test tests/deployment-package.test.ts tests/deployment-retention.test.ts
```
