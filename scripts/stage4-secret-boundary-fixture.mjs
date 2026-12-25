import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {checkPublicBuildSecrets} from './check-public-build-secrets.mjs';
const dir=await mkdtemp(join(tmpdir(),'intil-build-credential-fixture-'));
const fake='synthetic credential 123456789 plus +& quotation "';
const env={GEMINI_API_KEY:fake,SUPABASE_SECRET_KEY:'synthetic-only-supabase-marker',VITE_SAFE_LABEL:'public example'};
try{
 await mkdir(join(dir,'assets'));const chunk=join(dir,'assets','main.js');
 await writeFile(chunk,'console.log("public fixture")');
 assert.equal((await checkPublicBuildSecrets(dir,env)).files,1);
 for(const representation of [fake,JSON.stringify(fake).slice(1,-1),encodeURIComponent(fake),Buffer.from(fake).toString('base64'),Buffer.from(fake).toString('base64url')]){
   await writeFile(chunk,representation);
   await assert.rejects(checkPublicBuildSecrets(dir,env),e=>e.message==='Server-only credential found in public build.'&&!e.message.includes(fake));
 }
 await writeFile(chunk,'safe');
 await assert.rejects(checkPublicBuildSecrets(dir,{VITE_PRIVATE_API_KEY:'synthetic-never-ship'}),/client environment/);
 await assert.rejects(checkPublicBuildSecrets(dir,{INTIL_PUBLIC_SUPABASE_SECRET_KEY:'synthetic-never-ship'}),/client environment/);
 await writeFile(join(dir,'.env.local'),'synthetic example');
 await assert.rejects(checkPublicBuildSecrets(dir,env),/Credential-like file/);
 await rm(join(dir,'.env.local'));
 await writeFile(join(dir,'local.key'),'synthetic example');
 await assert.rejects(checkPublicBuildSecrets(dir,env),/Credential-like file/);
 await rm(join(dir,'local.key'));
 assert.equal((await checkPublicBuildSecrets(dir,env)).files,1);
 console.log('PASS credential boundary catches plain, JSON-escaped, URL-encoded and base64 canaries; VITE secrets and credential files blocked without exposing values.');
}finally{await rm(dir,{recursive:true,force:true});}
