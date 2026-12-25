import {readFile} from 'node:fs/promises';
const lock=JSON.parse(await readFile(new URL('../package-lock.json',import.meta.url),'utf8'));
let count=0,localBundled=0;
try{
 if(lock.lockfileVersion<3||!lock.packages||typeof lock.packages!=='object')throw Error();
 for(const [path,pkg] of Object.entries(lock.packages)){
   if(!path)continue;
   count++;
   if(pkg.link||typeof pkg.version!=='string')throw Error();
   if(!pkg.resolved){
     if(pkg.inBundle===true){localBundled++;continue;}
     throw Error();
   }
   const u=new URL(pkg.resolved);
   if(u.origin!=='https://registry.npmjs.org'||u.username||u.password||u.search||u.hash||!/^sha(?:512|384|256)-[A-Za-z0-9+/=]+(?:\s|$)/.test(pkg.integrity??''))throw Error();
 }
 console.log('PASS npm lockfile registry and integrity checks ('+count+' entries; '+localBundled+' bundled)');
}catch{console.error('Dependency lockfile failed approved registry/integrity check. Review privately before installing.');process.exitCode=1;}
