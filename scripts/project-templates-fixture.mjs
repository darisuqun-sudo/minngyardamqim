import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { INITIAL_PROJECT_BLUEPRINTS as projects, LEGACY_PROJECT_BLUEPRINTS as legacy, upgradeProjectTemplates } from '../src/data/projectTemplates.ts';
const custom=structuredClone(legacy[0]); custom.files[0].content+='\n// user edit';
const shuffled=Object.fromEntries(Object.entries(legacy[1]).reverse());
assert.deepEqual(upgradeProjectTemplates([legacy[0],shuffled]),projects);
assert.deepEqual(upgradeProjectTemplates([custom]),[custom]);
assert.deepEqual(upgradeProjectTemplates([]),[]);
assert.deepEqual(upgradeProjectTemplates(projects),projects);
const root=await mkdtemp(join(tmpdir(),'intil-project-templates-'));
let server;
try {
  for(const project of projects) {
    for(const file of project.files) {
      const path=join(root,project.id,file.path);
      await mkdir(dirname(path),{recursive:true});
      await writeFile(path,file.content);
    }
  }
  const cwd=join(root,'proj-2');
  const test=spawnSync(process.execPath,['--test','rag.test.ts'],{cwd,encoding:'utf8'});
  assert.equal(test.status,0,test.stdout+test.stderr);
  const demo=spawnSync(process.execPath,['demo.ts','سۈنئىي ئەقىل'],{cwd,encoding:'utf8'});
  assert.equal(demo.status,0,demo.stderr);
  assert.equal(JSON.parse(demo.stdout)[0].line,1);
  const missing=spawnSync(process.execPath,['demo.ts','no-matching-value'],{cwd,encoding:'utf8'});
  assert.equal(missing.stdout.trim(),'No matching lines');
  server=spawn(process.execPath,['server.ts'],{cwd:join(root,'proj-1'),stdio:['ignore','pipe','pipe'],env:{...process.env,PORT:'0'}});
  const base=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Starter did not listen')),5000);
    server.stdout.once('data',data=>{clearTimeout(timer);resolve(data.toString().trim())});
    server.once('exit',code=>{clearTimeout(timer);reject(new Error('Server exited '+code))});
  });
  assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/);
  const res=await fetch(base);
  assert.equal(res.status,200);
  assert.match(await res.text(),/Count words/);
  assert.deepEqual(await (await fetch(base+'/api/health')).json(),{status:'ok',mode:'local-rule-based'});
  assert.equal((await fetch(base+'/missing')).status,404);
  assert.equal((await fetch(base+'/api/health',{method:'POST'})).status,405);
  console.log('PASS: shipped project source runs locally; missing evidence and preserved user edits');
} finally {
  if(server && server.exitCode===null && server.signalCode===null){const stopped=new Promise(r=>server.once('exit',r));server.kill();await stopped;}
  await rm(root,{recursive:true,force:true});
}
