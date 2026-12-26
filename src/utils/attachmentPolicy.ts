/** Keep common credential files and recognizable text credentials out of
 * automatic attachment / export workflows. Not an exhaustive secret scanner. */
const ignoredDirectories = new Set([
  'node_modules','.git','dist','build','.next','.vscode','.idea','.gradle','__pycache__','out','target',
  '.ssh','.aws','.gnupg','.kube','.docker','.azure','.config','.secrets','.credentials','secrets','credentials','.terraform'
]);
const credentialNames = new Set(['.env','.envrc','.npmrc','.pypirc','.netrc','.git-credentials','.htpasswd',
  'token.json','credentials','credentials.json','credentials.yml','credentials.yaml','secrets.json','secrets.yml','secrets.yaml',
  'service-account.json','service_account.json','id_rsa','id_dsa','id_ecdsa','id_ed25519','authorized_keys','known_hosts']);
export const CHAT_ATTACHMENT_COUNT = 25;
export function credentialAttachmentPath(path: string): boolean {
  const segments=path.normalize('NFKC').replace(/\\/g,'/').toLowerCase().split('/').filter(Boolean);
  return segments.some((s,i)=>credentialNames.has(s)||s.startsWith('.env.')||s.startsWith('.envrc.')||/\.tfstate(?:\.backup)?$/.test(s)||/^(?:client[_-]secret|service[_-]account|credentials|secrets)[_.-].*\.(?:json|ya?ml|txt)$/.test(s)||
    /\.(?:pem|key|p12|pfx|kdbx|jks|keystore|ppk|gpg)$/.test(s)||
    (i<segments.length-1&&['.ssh','.aws','.gnupg','.kube','.docker','.azure','.config','.secrets','.credentials','secrets','credentials','.terraform','.git'].includes(s)));
}
// Only high-confidence provider formats; no matching text is logged. Plain
// passwords, arbitrary provider keys, encoded content and media are NOT covered.
export function containsLikelyCredential(text: string): boolean {
  return /AIza[\w-]{35}|\bAQ\.[A-Za-z0-9_-]{30,}|\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{40,}|\bsb_secret_[A-Za-z0-9_-]{20,}|-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|\bsk-(?:proj-|ant-|svcacct-)[A-Za-z0-9_-]{32,}|\bsk-[A-Za-z0-9]{40,}|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b|\bxox[baprs]-[A-Za-z0-9-]{20,}|\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}/.test(text);
}
export function skipProjectEntry(path:string):boolean {
  const parts=path.replace(/\\/g,'/').toLowerCase().split('/').filter(Boolean);
  return credentialAttachmentPath(path)||parts.some(p=>ignoredDirectories.has(p))||/\.(?:jar|class|apk|bin)$/.test(parts.at(-1)??'');
}
export function boundedAttachmentText(text:string):string {
  const marker='[Only an excerpt of this attachment is supplied.]\n';
  return text.length>60000?marker+text.slice(0,60000-marker.length):text;
}
