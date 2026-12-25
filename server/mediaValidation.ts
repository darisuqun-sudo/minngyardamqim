import { supportedChatMedia } from '../src/utils/chatRequest';
const hex=(b:Buffer,pattern:string,offset=0)=>b.subarray(offset,offset+pattern.length/2).toString('hex')===pattern;
const str=(b:Buffer,s:string,offset=0)=>b.subarray(offset,offset+s.length).toString('latin1')===s;
const riff=(b:Buffer,s:string)=>b.length>=12&&str(b,'RIFF')&&str(b,s,8);
const iso=(b:Buffer)=>b.length>=12&&str(b,'ftyp',4)&&b.readUInt32BE(0)>=12&&b.readUInt32BE(0)<=b.length;
const brand=(b:Buffer,brands:string[])=>{
  if(!iso(b))return false;
  const size=Math.min(b.readUInt32BE(0),256);
  return brands.some(x=>str(b,x,8)||Array.from({length:Math.floor(Math.max(0,size-16)/4)},(_,i)=>16+i*4).some(n=>str(b,x,n)));
};
const ebml=(b:Buffer)=>hex(b,'1a45dfa3')&&b.length>=8;
const frameSync=(b:Buffer)=>b.length>=4&&b[0]===255&&(b[1]&0xe0)===0xe0;
/** A bounded container/signature check, not a codec decoder or malware scan.
 * Never treat a filename or a caller's MIME declaration as proof of content. */
export function matchesMediaSignature(bytes:Buffer,mime:string):boolean {
  if(bytes.length<8)return false;
  switch(mime.toLowerCase().split(';')[0].trim()){
    case 'image/png':return hex(bytes,'89504e470d0a1a0a')&&bytes.length>=33&&str(bytes,'IHDR',12);
    case 'image/jpeg':return hex(bytes,'ffd8ff')&&hex(bytes,'ffd9',bytes.length-2);
    case 'image/webp':return riff(bytes,'WEBP');
    case 'image/heic':case 'image/heif':return brand(bytes,['heic','heix','hevc','hevx','heim','heis','hevm','hevs','mif1','msf1']);
    case 'application/pdf':return str(bytes,'%PDF-');
    case 'audio/webm':case 'video/webm':return ebml(bytes);
    case 'audio/ogg':case 'audio/opus':return str(bytes,'OggS');
    case 'audio/m4a':case 'audio/mp4':case 'video/mp4':case 'video/3gpp':return iso(bytes)&&!brand(bytes,['heic','heix','hevc','hevx','mif1','msf1','avif']);
    case 'video/quicktime':return iso(bytes)||bytes.length>=12&&['moov','mdat','wide'].some(s=>str(bytes,s,4));
    case 'audio/wav':return riff(bytes,'WAVE');
    case 'audio/flac':return str(bytes,'fLaC');
    case 'audio/aiff':return str(bytes,'FORM')&&(str(bytes,'AIFF',8)||str(bytes,'AIFC',8));
    case 'audio/aac':return str(bytes,'ADIF')||(frameSync(bytes)&&(bytes[1]&0xf6)===0xf0);
    case 'audio/mp3':case 'audio/mpeg':return str(bytes,'ID3')||frameSync(bytes);
    case 'video/mpeg':return hex(bytes,'000001ba')||hex(bytes,'000001b3')||bytes.length>=189&&bytes[0]===0x47&&bytes[188]===0x47;
    case 'video/x-msvideo':return riff(bytes,'AVI ');
    case 'video/x-flv':return str(bytes,'FLV');
    default:return false;
  }
}
export const MAX_MEDIA_BASE64=3_750_000;
export function validateMediaBase64(value:unknown,mime:unknown):boolean {
  if(typeof value!=='string'||typeof mime!=='string'||!supportedChatMedia(mime)||!value.length||
    value.length>MAX_MEDIA_BASE64||value.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))return false;
  const bytes=Buffer.from(value,'base64');
  return bytes.toString('base64')===value&&matchesMediaSignature(bytes,mime);
}
type AudioResult={ok:true;mime:string;base64:string}|{ok:false;status:400|413|415;code:'INVALID_AUDIO'|'AUDIO_TOO_LARGE'|'UNSUPPORTED_AUDIO'};
const audioMimes=new Set(['audio/webm','audio/ogg','audio/m4a','audio/wav','audio/aac','audio/mp3','audio/mpeg','audio/flac','audio/opus','audio/aiff']);
export function validateAudioInput(value:unknown,mime:unknown):AudioResult{
  if(typeof value!=='string'||!value||typeof mime!=='string'||mime.length>120)return {ok:false,status:400,code:'INVALID_AUDIO'};
  const prefix=/^data:(audio\/[a-z0-9.+-]+)(?:;[^,;]+)*;base64,/i.exec(value);
  const clean=prefix?value.slice(prefix[0].length):value;
  const normalize=(m:string)=>{const v=m.toLowerCase().split(';')[0].trim();return v==='audio/mp4'?'audio/m4a':v};
  const base=normalize(mime);
  if(clean.length>MAX_MEDIA_BASE64)return {ok:false,status:413,code:'AUDIO_TOO_LARGE'};
  if(!audioMimes.has(base))return {ok:false,status:415,code:'UNSUPPORTED_AUDIO'};
  if(prefix&&normalize(prefix[1])!==base)return {ok:false,status:400,code:'INVALID_AUDIO'};
  if(!validateMediaBase64(clean,base))return {ok:false,status:400,code:'INVALID_AUDIO'};
  return {ok:true,mime:base,base64:clean};
}
