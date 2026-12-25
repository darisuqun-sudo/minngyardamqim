import { readdir, readFile, lstat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const serverOnly = new Set([
  'GEMINI_API_KEY','GEMINI_API_KEYS','SUPABASE_SECRET_KEY','VISITOR_IDENTITY_KEY',
  'ADMIN_PASSWORD','TELEGRAM_EDITORIAL_IMPORT_KEY','CLOUDFLARE_WORKERS_AI_TOKEN',
]);
const sensitiveName = /(?:^|_)(?:API_?KEYS?|SECRET_?KEYS?|SECRET|TOKEN|PASSWORD|PRIVATE_KEY|ACCESS_KEY|IDENTITY_KEY|SIGNING_KEY|SERVICE_ROLE_KEY|KEY)(?:$|_)/i;
const forbiddenName = /^(?:\.env(?:\..*)?|\.npmrc|\.pypirc|\.netrc|\.git-credentials|credentials\.json|secrets\.json|token\.json|id_(?:rsa|dsa|ecdsa|ed25519)|client[_-]secret.*\.json|service[_-]account.*\.json)$/i;
const keyExtension = /\.(?:pem|key|p12|pfx|jks|keystore|ppk|kdbx)$/i;
const forbiddenDirectory = /^(?:\.ssh|\.aws|\.gnupg|\.kube|\.credentials|\.secrets|\.git)$/i;

function secretVariants(env) {
  const variants=new Set();
  for(const [name,value] of Object.entries(env)) {
    if(!serverOnly.has(name)&&!sensitiveName.test(name))continue;
    if(typeof value!=='string'||value.trim().length<8)continue;
    const values=name==='GEMINI_API_KEYS'?[value,value.trim(),...value.split(/[\s,]+/).map(x=>x.trim()).filter(Boolean)]:[value,value.trim()];
    for(const secret of values) {
      variants.add(secret);
      variants.add(JSON.stringify(secret).slice(1,-1));
      variants.add(Buffer.from(secret).toString('base64'));
      variants.add(Buffer.from(secret).toString('base64url'));
      try{variants.add(encodeURIComponent(secret));}catch{}
    }
  }
  return [...variants].filter(v=>v.length>=8).map(v=>Buffer.from(v));
}

/** Never serialize a credential, detected substring, filename, or raw error.
 * The caller may inspect private build configuration separately if a guard fails.
 * Only the public artifact is opened; no .env, runtime stores, or history reads. */
export async function checkPublicBuildSecrets(root, env=process.env) {
  const exposed=Object.keys(env).filter(k=>(k.startsWith('VITE_')||k.startsWith('INTIL_PUBLIC_'))&&sensitiveName.test(k)&&typeof env[k]==='string'&&env[k].length>0);
  if(exposed.length)throw new Error('Secret-like client environment variable; build blocked.');
  const needles=secretVariants(env);
  const base=resolve(root);
  const rootStat=await lstat(base);
  if(!rootStat.isDirectory()||rootStat.isSymbolicLink())throw new Error('Invalid public build root.');
  let files=0,total=0;
  async function walk(dir) {
    for(const item of await readdir(dir,{withFileTypes:true})){
      const path=resolve(dir,item.name);
      if(path!==base&&!path.startsWith(base+sep))throw new Error('Artifact path is outside public build.');
      if(item.isSymbolicLink())throw new Error('Symbolic link in public build.');
      if(forbiddenName.test(item.name)||keyExtension.test(item.name)||forbiddenDirectory.test(item.name))throw new Error('Credential-like file in public build.');
      if(item.isDirectory()){await walk(path);continue;}
      if(!item.isFile())throw new Error('Unsupported file in public build.');
      const stat=await lstat(path);
      total+=stat.size;files++;
      if(files>5000||total>128*1024*1024||stat.size>32*1024*1024)throw new Error('Public build scan bounds exceeded.');
      const data=await readFile(path);
      for(const needle of needles){if(data.includes(needle))throw new Error('Server-only credential found in public build.');}
    }
  }
  await walk(base);
  if(!files)throw new Error('Public build missing or empty.');
  return {files};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try {const {files}=await checkPublicBuildSecrets('dist');console.log('PASS public-build credentials boundary ('+files+' files checked)');}
  catch {console.error('Public-build credential boundary failed. Inspect the private configuration without printing or exposing secret values.');process.exitCode=1;}
}
