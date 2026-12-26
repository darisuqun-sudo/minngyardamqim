import assert from 'node:assert/strict';
import {pushCodeToGitHub,createGitHubRepo,PROTECTED_GITHUB_EXPORT,getStoredLastRepo} from '../src/utils/githubService.ts';
const storage=new Map();
globalThis.window={IntilAccountVault:{storage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)}}};
const original=globalThis.fetch,calls=[];
globalThis.fetch=async(input,init={})=>{
 const url=new URL(String(input));assert.equal(url.origin,'https://api.github.com');
 assert.equal(init.redirect,'error');assert.equal(init.cache,'no-store');
 const method=init.method??'GET',body=init.body?JSON.parse(init.body):null;
 calls.push({url,method,body});
 if(url.pathname==='/user/repos')return Response.json({id:1,name:'sample',full_name:'owner/sample',private:body.private,html_url:'https://github.com/owner/sample'});
 if(method==='GET')return new Response(null,{status:404});
 assert.equal(method,'PUT');return Response.json({content:{html_url:'https://github.com/team/sample/blob/main/demo.py'},commit:{sha:'fixture'}});
};
const token='synthetic-tab-authorization-only';
const payload={token,owner:'team',repo:'sample',path:'src/hello.py',branch:'feature/uyghur',message:'Add demo',content:'print("hello")'};
// Construct synthetic patterns in memory; never use or print actual secrets.
const canaries=['AQ'+'.'+'x'.repeat(40),'AI'+'za'+'x'.repeat(35),'gh'+'p_'+'x'.repeat(36),'github'+'_pat_'+'x'.repeat(62),'sb'+'_secret_'+'x'.repeat(32),'-----BEGIN '+'PRIVATE KEY-----',token,'sk'+'-proj-'+'x'.repeat(80),'sk'+'-ant-'+'x'.repeat(70),'sk'+'-'+'x'.repeat(48),'AK'+'IA'+'X'.repeat(16),'AS'+'IA'+'X'.repeat(16),'xox'+'b-'+'x'.repeat(40),'sk'+'_live_'+'x'.repeat(30)];
try {
 for(const secret of canaries) {
   assert.equal((await pushCodeToGitHub({...payload,content:secret})).error,PROTECTED_GITHUB_EXPORT);
   assert.equal((await pushCodeToGitHub({...payload,message:secret})).error,PROTECTED_GITHUB_EXPORT);
   assert.equal((await createGitHubRepo(token,'sample',true,secret)).error,PROTECTED_GITHUB_EXPORT);
 }
 for(const path of ['.env.local','.envrc','project/.envrc.local','terraform.tfstate','infra/.terraform/config.json','nested/private.pem','project/credentials.json','project/.ssh/config'])assert.equal((await pushCodeToGitHub({...payload,path})).error,PROTECTED_GITHUB_EXPORT);
 for(const path of ['../outside.py','src//main.py','src/../main.py','src\\main.py'])assert.equal((await pushCodeToGitHub({...payload,path})).success,false);
 assert.equal(calls.length,0,'protected inputs must not contact GitHub');
 assert.ok((await createGitHubRepo(token,'sample')).success);assert.equal(calls.at(-1).body.private,true);
 assert.ok((await createGitHubRepo(token,'sample',false)).success);assert.equal(calls.at(-1).body.private,false);
 const path='src/ئۇيغۇر code.py',branch='feature/one&ref=other';
 assert.ok((await pushCodeToGitHub({...payload,path,branch})).success);
 const read=calls.at(-2),write=calls.at(-1);
 assert.equal(read.url.searchParams.get('ref'),branch);assert.equal([...read.url.searchParams].length,1);
 assert.equal(decodeURIComponent(write.url.pathname),'/repos/team/sample/contents/'+path);
 assert.equal(write.body.branch,branch);assert.equal(Buffer.from(write.body.content,'base64').toString('utf8'),payload.content);
 assert.equal(getStoredLastRepo(),'team/sample');
 console.log('PASS GitHub export blocks credential canaries and unsafe paths before network; private default, explicit public, exact encoded destination and branch, safe mocked push');
}finally{globalThis.fetch=original;delete globalThis.window}
