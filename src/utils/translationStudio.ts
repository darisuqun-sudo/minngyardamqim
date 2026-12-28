// Deliberately bounded pilot. No remote file retrieval, no provider credentials.
export const MAX_SOURCE_CHARS = 120_000;
export const MAX_UNIT_CHARS = 2400;
export const MAX_UNITS = 1000;
export type TranslationKind = 'book'|'srt';
export type TranslationUnit = { source:string; timing?:string };
export type Rights = ''|'owned'|'permission'|'public-domain'|'CC BY 4.0'|'CC BY-SA 4.0'|'CC BY-NC 4.0'|'CC BY-NC-SA 4.0'|'restricted';
export type Provenance = {title:string;author:string;url:string;rights:Rights;evidence:string;confirmed:boolean};
export const allowedRights = ['owned','permission','public-domain','CC BY 4.0','CC BY-SA 4.0','CC BY-NC 4.0','CC BY-NC-SA 4.0'] as const;
function safeField(s:string,max:number) { return s.trim().length>0 && s.length<=max && !/[\x00-\x1f\x7f]/.test(s); }
export function safeSourceUrl(s:string) {
  if(!s || s.length>1000 || /[\x00-\x20\x7f]/.test(s)) return false;
  try { const u = new URL(s); return u.protocol==='https:' && !u.username && !u.password && !u.port && !!u.hostname && !u.hash; } catch { return false; }
}
export function readyProvenance(p:Provenance) {
  return p.confirmed && allowedRights.some(r=>r===p.rights) && safeField(p.title,200) && safeField(p.author,200)
    && (!p.url || safeSourceUrl(p.url)) && (p.rights==='owned' || (safeSourceUrl(p.url) && safeField(p.evidence,500)));
}
export function parseTranslationSource(kind:TranslationKind, raw:string):TranslationUnit[] {
  if(raw.length>MAX_SOURCE_CHARS || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(raw)) throw Error('source');
  const content=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
  if(!content) throw Error('source');
  const blocks=content.split(/\n[ \t]*\n+/);
  if(blocks.length>MAX_UNITS) throw Error('source');
  if(kind==='book') {
    const units:TranslationUnit[]=[];
    for(const paragraph of blocks){
      const lines=paragraph.split('\n');
      let current='';
      for(const line of lines){
        if(line.length>MAX_UNIT_CHARS) throw Error('source'); // never cut mid-word silently
        if(current.length+1+line.length>MAX_UNIT_CHARS){units.push({source:current.trim()});current='';}
        current+=(current?'\n':'')+line;
      }
      if(current.trim())units.push({source:current.trim()});
    }
    if(!units.length||units.length>MAX_UNITS)throw Error('source');
    return units;
  }
  const stamp='(\\d{2}):([0-5]\\d):([0-5]\\d),(\\d{3})';
  const timing=new RegExp('^'+stamp+' --> '+stamp+'$');
  return blocks.map((block,i)=>{
    const lines=block.split('\n');
    if(lines[0].trim()!==String(i+1))throw Error('source');
    const match=timing.exec(lines[1]??'');
    if(!match)throw Error('source');
    const milli=(offset:number)=>((Number(match[offset])*60+Number(match[offset+1]))*60+Number(match[offset+2]))*1000+Number(match[offset+3]);
    if(milli(1)>=milli(5))throw Error('source');
    const source=lines.slice(2).join('\n').trim();
    if(!source||source.length>MAX_UNIT_CHARS||/-->|<[^>]*>/.test(source))throw Error('source'); // plain SRT only
    return {source,timing:lines[1]};
  });
}
export function validTranslationOutput(kind:TranslationKind,text:string) {
  return !!text.trim() && text.length<=12_000 && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text)
    && (kind!=='srt'||(!/-->|<[^>]*>|\n[ \t]*\n|\r/.test(text)));
}
export function reviewedTranslation(kind:TranslationKind,units:TranslationUnit[],results:string[],reviews:boolean[]){
  return units.length>0&&units.length===results.length&&units.length===reviews.length&&
    units.every((_,i)=>reviews[i]===true&&validTranslationOutput(kind,results[i]));
}
export function attribution(p:Provenance) {
  if(!readyProvenance(p))throw Error('rights');
  return ['Uyghur translation draft — human-reviewed, not certified.',
    'Title: '+p.title.trim(),'Author: '+p.author.trim(),'Original source: '+(p.url||'Own material'),
    'Rights declared by user: '+p.rights, p.rights.startsWith('CC ')?'License: https://creativecommons.org/licenses/'+p.rights.split(' ')[1].toLowerCase()+'/4.0/':'','Evidence/permission: '+(p.evidence.trim()||'Own material'),
    'Changes: translated into Uyghur. Respect attribution, license, commercial-use and redistribution conditions.',
    p.rights.includes('SA')?'ShareAlike: retain a compatible license on adaptations.':'',
    p.rights.includes('NC')?'NonCommercial: do not use commercially.':''].filter(Boolean).join('\n');
}
export function exportTranslation(kind:TranslationKind,units:TranslationUnit[],results:string[],reviews:boolean[],p:Provenance){
  if(!readyProvenance(p)||!reviewedTranslation(kind,units,results,reviews))throw Error('unfinished');
  if(kind==='srt'){
    if(units.some(x=>!x.timing))throw Error('source');
    return {name:'uyghur-subtitles.srt',content:units.map((u,i)=>String(i+1)+'\n'+u.timing+'\n'+results[i].trim()).join('\n\n')+'\n',credits:attribution(p)};
  }
  return {name:'uyghur-book-excerpt.txt',content:attribution(p)+'\n\n'+results.map(x=>x.trim()).join('\n\n')+'\n',credits:null};
}
