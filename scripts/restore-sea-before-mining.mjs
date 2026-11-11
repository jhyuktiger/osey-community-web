/** Local source/preview recovery. Default is read-only; no guest data is copied. */
import { readFile,writeFile,mkdir,lstat,copyFile,rename } from 'node:fs/promises';
import { resolve,dirname,join,isAbsolute } from 'node:path';
import { fileURLToPath,pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
const repo=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const defaultCheckpoint=resolve(repo,'../checkpoints/2026-11-09-before-mining');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const recoveryUtility=path=>/^scripts\/restore-sea-before-(?:mining|mine-expansion|bitcoin-park)\.mjs$/.test(path);
function safePath(path){
 if(typeof path!=='string'||isAbsolute(path)||path.split('/').some(p=>!p||p==='.'||p==='..')||path.includes('\\')||!(/^(public\/sea(?:\/|\.html$)|out\/sea(?:\/|\.html$)|(?:worker\/sea-(?:core|room|admin-auth|operations)\.ts|worker\/index\.ts|wrangler\.jsonc)$|tests\/(?:sea-[^/]+|presence(?:-(?:client|deployment|worker))?)\.test\.ts$|scripts\/(?:verify-sea-runtime|check-presence-config|preview-sea-operations|restore-sea-before-(?:mining|mine-expansion|bitcoin-park))\.mjs$)/).test(path))throw Error('Unsafe checkpoint path: '+path);
 return path;
}
async function noLinks(root,path){
 let current=root;
 for(const part of path.split('/')){current=join(current,part);try{if((await lstat(current)).isSymbolicLink())throw Error('Unsafe symbolic link: '+current);}catch(e){if(e.code==='ENOENT')break;throw e;}}
}
export async function restoreCheckpoint({workspace=repo,checkpoint=defaultCheckpoint,restore=false}={}){
 workspace=resolve(workspace);checkpoint=resolve(checkpoint);
 const manifest=JSON.parse(await readFile(join(checkpoint,'manifest.json'),'utf8'));
 if(manifest.version!==1||resolve(manifest.workspace)!==workspace)throw Error('Checkpoint workspace mismatch.');
 const entries=[...manifest.files.map(e=>({...e,area:'source'})),...manifest.preview.map(e=>({...e,area:'preview'}))];
 const added=manifest.addedFiles||[],seen=new Set();
 for(const entry of entries){safePath(entry.path);if(seen.has(entry.path))throw Error('Duplicate checkpoint path');seen.add(entry.path);await noLinks(checkpoint,entry.area+'/'+entry.path);await noLinks(workspace,entry.path);if(digest(await readFile(join(checkpoint,entry.area,entry.path)))!==entry.sha256)throw Error('Checkpoint hash mismatch: '+entry.path);}
 for(const path of added){safePath(path);if(recoveryUtility(path))throw Error('Recovery utilities cannot be removed: '+path);if(seen.has(path))throw Error('Added file conflicts with snapshot');await noLinks(workspace,path);seen.add(path);}
 const result={restored:false,sourceFiles:manifest.files.length,previewFiles:manifest.preview.length,addedFiles:added.length,preservedUtilities:entries.filter(entry=>recoveryUtility(entry.path)).length,rescue:null};
 if(!restore)return result;
 const rescue=join(checkpoint,'rescues',new Date().toISOString().replace(/[:.]/g,'-'));await mkdir(rescue,{recursive:true});
 // All current bytes are rescued before the first replacement.
 for(const path of seen){try{const file=join(workspace,path);if(!(await lstat(file)).isFile())throw Error('Expected regular file: '+path);await mkdir(dirname(join(rescue,path)),{recursive:true});await copyFile(file,join(rescue,path));}catch(e){if(e.code!=='ENOENT')throw e;}}
 await writeFile(join(rescue,'recovery.json'),JSON.stringify({workspace,checkpoint,paths:[...seen]},null,2)+'\n');
 // Keep current recovery tools after verifying and rescuing them; old copies
 // may not understand newer checkpoints. Only feature source is rolled back.
 for(const entry of entries){if(recoveryUtility(entry.path))continue;const dest=join(workspace,entry.path);await mkdir(dirname(dest),{recursive:true});await copyFile(join(checkpoint,entry.area,entry.path),dest);}
 // Move only this feature's explicitly registered new files; preserve a second
 // copy in rescue if source/export paths were both registered.
 for(const path of added){try{await rename(join(workspace,path),join(rescue,path));}catch(e){if(e.code!=='ENOENT')throw e;}}
 return {...result,restored:true,rescue};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const unknown=process.argv.slice(2).filter(v=>v!=='--restore');
 if(unknown.length)throw Error('Usage: node scripts/restore-sea-before-mining.mjs [--restore]');
 const result=await restoreCheckpoint({restore:process.argv.includes('--restore')});
 console.log(JSON.stringify(result,null,2));
 if(!result.restored)console.log('Read-only check complete. Add --restore to restore source and preview, with a rescue copy first.');
}
