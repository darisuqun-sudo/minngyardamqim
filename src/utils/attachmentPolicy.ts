/** Prevent opaque project scans from silently reading well-known credential files.
 * This is intentionally a filename defence, not a complete secret detector. */
const ignoredDirectories = new Set([
  'node_modules','.git','dist','build','.next','.vscode','.idea','.gradle','__pycache__','out','target',
  '.ssh','.aws','.gnupg','.kube','.docker','.azure','.config','.secrets','.credentials','secrets','credentials'
]);
const credentialNames = new Set(['.env','.npmrc','.pypirc','.netrc','.git-credentials','.htpasswd',
  'token.json','credentials','credentials.json','credentials.yml','credentials.yaml','secrets.json','secrets.yml','secrets.yaml',
  'service-account.json','service_account.json','id_rsa','id_dsa','id_ecdsa','id_ed25519','authorized_keys','known_hosts']);
export const CHAT_ATTACHMENT_COUNT = 25;
export function credentialAttachmentPath(path: string): boolean {
  const segments=path.normalize('NFKC').replace(/\\/g,'/').toLowerCase().split('/').filter(Boolean);
  return segments.some((s,i)=>credentialNames.has(s)||s.startsWith('.env.')||/^(?:client[_-]secret|service[_-]account|credentials|secrets)[_.-].*\.(?:json|ya?ml|txt)$/.test(s)||
    /\.(?:pem|key|p12|pfx|kdbx|jks|keystore|ppk|gpg)$/.test(s)||
    (i<segments.length-1&&['.ssh','.aws','.gnupg','.kube','.docker','.azure','.config','.secrets','.credentials','secrets','credentials','.git'].includes(s)));
}
export function skipProjectEntry(path:string):boolean {
  const parts=path.replace(/\\/g,'/').toLowerCase().split('/').filter(Boolean);
  return credentialAttachmentPath(path)||parts.some(p=>ignoredDirectories.has(p))||/\.(?:jar|class|apk|bin)$/.test(parts.at(-1)??'');
}
export function boundedAttachmentText(text:string):string {
  const marker='[Only an excerpt of this attachment is supplied.]\n';
  return text.length>60000?marker+text.slice(0,60000-marker.length):text;
}
