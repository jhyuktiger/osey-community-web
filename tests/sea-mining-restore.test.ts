import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,readFile,rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
// @ts-expect-error Recovery utility is JavaScript, tested at its real filesystem boundary.
import { restoreCheckpoint } from '../scripts/restore-sea-before-mining.mjs';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
test('checkpoint restore previews first, rescues changed/new files and never touches guest storage',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'osey-restore-')),workspace=join(dir,'app'),checkpoint=join(dir,'checkpoint');
 try{
  await mkdir(join(workspace,'public/sea'),{recursive:true});await mkdir(join(workspace,'out'),{recursive:true});await mkdir(join(workspace,'.wrangler'),{recursive:true});
  await mkdir(join(checkpoint,'source/public/sea'),{recursive:true});await mkdir(join(checkpoint,'preview/out'),{recursive:true});
  await writeFile(join(checkpoint,'source/public/sea/world.js'),'original');await writeFile(join(checkpoint,'preview/out/sea.html'),'preview');
  await writeFile(join(workspace,'public/sea/world.js'),'changed');await writeFile(join(workspace,'public/sea/mining.js'),'new');await writeFile(join(workspace,'out/sea.html'),'newpreview');await writeFile(join(workspace,'.wrangler/private'),'keep');
  await writeFile(join(checkpoint,'manifest.json'),JSON.stringify({version:1,workspace,files:[{path:'public/sea/world.js',sha256:hash('original')}],preview:[{path:'out/sea.html',sha256:hash('preview')}],addedFiles:['public/sea/mining.js']}));
  const dry=await restoreCheckpoint({workspace,checkpoint});assert.equal(dry.restored,false);assert.equal(await readFile(join(workspace,'public/sea/world.js'),'utf8'),'changed');
  const result=await restoreCheckpoint({workspace,checkpoint,restore:true});assert.equal(result.restored,true);assert.ok(result.rescue);
  assert.equal(await readFile(join(workspace,'public/sea/world.js'),'utf8'),'original');assert.equal(await readFile(join(workspace,'out/sea.html'),'utf8'),'preview');
  assert.equal(await readFile(join(result.rescue!,'public/sea/world.js'),'utf8'),'changed');assert.equal(await readFile(join(result.rescue!,'public/sea/mining.js'),'utf8'),'new');
  assert.equal(await readFile(join(workspace,'.wrangler/private'),'utf8'),'keep');
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('restore refuses a tampered snapshot and paths outside the allowed public/worker/test files',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'osey-restore-invalid-')),workspace=join(dir,'app'),checkpoint=join(dir,'cp');
 try{await mkdir(checkpoint,{recursive:true});await mkdir(workspace);await writeFile(join(checkpoint,'manifest.json'),JSON.stringify({version:1,workspace,files:[{path:'../private',sha256:hash('x')}],preview:[],addedFiles:[]}));await assert.rejects(restoreCheckpoint({workspace,checkpoint,restore:true}),/Unsafe/);}finally{await rm(dir,{recursive:true,force:true});}
});

test('restoring feature files verifies and rescues old utilities while retaining the current recovery tools',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'osey-restore-tools-')),workspace=join(dir,'app'),checkpoint=join(dir,'cp');
 const tools=['mining','mine-expansion','bitcoin-park'].map(name=>'scripts/restore-sea-before-'+name+'.mjs');
 try{
  await mkdir(join(workspace,'public/sea'),{recursive:true});await mkdir(join(workspace,'scripts'),{recursive:true});
  await mkdir(join(checkpoint,'source/public/sea'),{recursive:true});await mkdir(join(checkpoint,'source/scripts'),{recursive:true});
  await writeFile(join(workspace,'public/sea/world.js'),'changed world');await writeFile(join(checkpoint,'source/public/sea/world.js'),'old world');
  for(const path of tools){await writeFile(join(workspace,path),'current utility');await writeFile(join(checkpoint,'source',path),'old utility');}
  const manifest={version:1,workspace,files:[{path:'public/sea/world.js',sha256:hash('old world')},...tools.map(path=>({path,sha256:hash('old utility')}))],preview:[],addedFiles:[] as string[]};
  await writeFile(join(checkpoint,'manifest.json'),JSON.stringify(manifest));
  await writeFile(join(checkpoint,'source',tools[1]),'tampered utility');
  await assert.rejects(restoreCheckpoint({workspace,checkpoint,restore:true}),/Checkpoint hash mismatch/);
  assert.equal(await readFile(join(workspace,'public/sea/world.js'),'utf8'),'changed world');
  await writeFile(join(checkpoint,'source',tools[1]),'old utility');
  const result=await restoreCheckpoint({workspace,checkpoint,restore:true});
  assert.equal(result.preservedUtilities,3);assert.equal(await readFile(join(workspace,'public/sea/world.js'),'utf8'),'old world');
  for(const path of tools){assert.equal(await readFile(join(workspace,path),'utf8'),'current utility');assert.equal(await readFile(join(result.rescue!,path),'utf8'),'current utility');}
  manifest.addedFiles=[tools[0]];manifest.files=manifest.files.filter(entry=>entry.path!==tools[0]);
  await writeFile(join(checkpoint,'manifest.json'),JSON.stringify(manifest));
  await assert.rejects(restoreCheckpoint({workspace,checkpoint}),/Recovery utilities cannot be removed/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
