import type { KnowledgeDoc } from '../types';
export const MAX_KNOWLEDGE_BYTES=256*1024;
export const MAX_KNOWLEDGE_COLLECTION_BYTES=7*1024*1024;
export const ANALYSIS_CHARS=8000;
export const knowledgeBytes=(value:string)=>new TextEncoder().encode(value).length;
export const knowledgeKey=(value:string)=>value.normalize('NFKC').replace(/\u0640/g,'').toLowerCase().trim();
const stopWords=new Set('a an the is are what where when why how which who did do does in on of for to and or was were this that about from with be by it you can please tell me explain find بولسا بۇ شۇ قانداق نېمە نىمە قايسى قەيەردە قەدەر ھەققىدە بارمۇ بولامدۇ ۋە بىلەن ئۈچۈن ne nedir nasıl hangi nerede için ile ve bir mı mi bu şu ما ماذا كيف أين هل في من عن على و هو هي هذا هذه'.split(' '));
const terms=(s:string)=>[...new Set((knowledgeKey(s).match(/[\p{L}\p{N}\p{M}]+/gu)||[]).filter(word=>!stopWords.has(word)&&(word.length>1||/^\d$/.test(word))))];
export interface KnowledgeEvidence {line:number;text:string;partial:boolean}
export function retrieveKnowledgeEvidence(content:string,question:string):KnowledgeEvidence[]{
  const query=terms(question).slice(0,32);if(!query.length)return [];
  const hits: Array<KnowledgeEvidence & {score:number}>=[];
  content.split(/\r\n|\n|\r/).forEach((line,i)=>{
    let best: (KnowledgeEvidence & {score:number})|undefined;
    for(let start=0;start<line.length;start+=480){
      const text=line.slice(start,start+700);
      const words=new Set(terms(text));
      const score=query.filter(term=>words.has(term)).length;
      if(score>0&&(!best||score>best.score))best={line:i+1,text,partial:line.length>text.length,score};
      if(start+700>=line.length)break;
    }
    if(best)hits.push(best);
  });
  return hits.sort((a,b)=>b.score-a.score||a.line-b.line).slice(0,5).map(({score,...hit})=>hit);
}
export function validKnowledgeEvidence(value:unknown):value is KnowledgeEvidence[]{
  if(!Array.isArray(value)||value.length<1||value.length>5)return false;
  const seen=new Set<number>();
  return value.every(row=>row&&Number.isSafeInteger(row.line)&&row.line>0&&!seen.has(row.line)&&seen.add(row.line)&&typeof row.text==='string'&&row.text.trim().length>0&&row.text.length<=700&&typeof row.partial==='boolean');
}
export type KnowledgeAnswer={answer:string;lines:number[];insufficient:boolean};
export function validateKnowledgeAnswer(value:unknown,evidence:KnowledgeEvidence[]):KnowledgeAnswer|null {
  if(!value||typeof value!=='object')return null;
  const v=value as Record<string,unknown>;
  if(typeof v.answer!=='string'||!v.answer.trim()||v.answer.length>6000||typeof v.insufficient!=='boolean'||!Array.isArray(v.lines))return null;
  const lines=v.lines;
  if(!lines.every(line=>Number.isSafeInteger(line)&&evidence.some(hit=>hit.line===line))||new Set(lines).size!==lines.length||
    (v.insufficient?lines.length!==0:lines.length<1))return null;
  return {answer:v.answer.trim(),lines:[...lines],insufficient:v.insufficient};
}
export type KnowledgeAnalysis={summary:string;insights:string[];suggestedTags:string[];analyzedChars:number};
export function validateKnowledgeAnalysis(value:unknown,expected:number):KnowledgeAnalysis|null{
  if(!value||typeof value!=='object')return null;
  const v=value as Record<string,unknown>;
  const valid=(rows:unknown,limit:number,max:number):rows is string[]=>Array.isArray(rows)&&rows.length<=limit&&rows.every(row=>typeof row==='string'&&row.trim().length>0&&row.length<=max);
  if(typeof v.summary!=='string'||!v.summary.trim()||v.summary.length>3000||
    !valid(v.insights,12,800)||!valid(v.suggestedTags,12,80)||v.analyzedChars!==expected)return null;
  return {summary:v.summary.trim(),insights:v.insights.map(x=>x.trim()),suggestedTags:[...new Set(v.suggestedTags.map(x=>x.trim()))],analyzedChars:expected};
}
const extTypes:Record<string,KnowledgeDoc['fileType']>={txt:'text',md:'markdown',json:'json',ts:'code',tsx:'code',js:'code',jsx:'code',py:'code',html:'code',css:'code'};
export function knowledgeFileType(name:string){return extTypes[name.split('.').pop()?.toLowerCase()||'']||null;}
export function validKnowledgeContent(content:string,type:KnowledgeDoc['fileType']):boolean{
  if(!content.trim()||content.includes('\u0000')||knowledgeBytes(content)>MAX_KNOWLEDGE_BYTES)return false;
  if(type==='json'){try{JSON.parse(content.replace(/^\uFEFF/,''));}catch{return false;}}
  return type!=='pdf';
}
export function knowledgeFilename(doc:KnowledgeDoc){
  const safe=(s:string)=>s.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').trim().slice(0,180)||'document';
  if(doc.originalFileName&&knowledgeFileType(doc.originalFileName)===doc.fileType)return safe(doc.originalFileName);
  return safe(doc.title)+({markdown:'.md',json:'.json',text:'.txt',code:'.txt',pdf:'.txt'}[doc.fileType]||'.txt');
}
