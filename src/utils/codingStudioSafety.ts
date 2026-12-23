// Interactive scripts must be run in the time-limited console, not in an HTML preview.
// Parsing in a disconnected template keeps content inert; reconstruct allowed elements
// rather than inserting the supplied HTML or its attributes into the parent document.
const elements=new Set('html head body title style div main header footer nav section article aside p h1 h2 h3 h4 h5 h6 span strong b em i small mark br hr ul ol li dl dt dd blockquote pre code table caption thead tbody tfoot tr th td a img button label input textarea select option details summary figure figcaption'.split(' '));
const attributes=new Set('id class style title alt lang dir width height colspan rowspan scope type value placeholder checked disabled selected open role'.split(' '));
export function staticHtmlPreview(input:string):string {
  if(input.length>64_000)throw Error('Preview is limited to 64,000 characters.');
  const template=document.createElement('template');template.innerHTML=input;
  const output=document.createElement('div');
  const append=(node:Node,target:HTMLElement)=>{
    if(node.nodeType===Node.TEXT_NODE){target.appendChild(document.createTextNode(node.textContent||''));return;}
    if(node.nodeType!==Node.ELEMENT_NODE)return;
    const el=node as Element,name=el.localName;
    if(el.namespaceURI!=='http://www.w3.org/1999/xhtml'||!elements.has(name))return;
    if(['html','head','body'].includes(name)){for(const child of Array.from(el.childNodes))append(child,target);return;}
    const clean=document.createElement(name);
    for(const attr of Array.from(el.attributes)){
      const key=attr.name.toLowerCase();
      if(attributes.has(key)||/^aria-[a-z-]+$/.test(key))clean.setAttribute(key,attr.value);
      else if(name==='img'&&key==='src'&&/^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(attr.value))clean.setAttribute('src',attr.value);
      else if(name==='a'&&key==='href'&&attr.value.startsWith('#'))clean.setAttribute('href',attr.value);
    }
    for(const child of Array.from(el.childNodes))append(child,clean);
    target.appendChild(clean);
  };
  for(const child of Array.from(template.content.childNodes))append(child,output);
  return '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; form-action \'none\'; base-uri \'none\'; object-src \'none\'">'+output.innerHTML;
}
export function runnerTarget(language:string):'javascript'|'python'|'html'|null{
  switch(language.toLowerCase()){
    case 'js':case 'javascript':return 'javascript';
    case 'py':case 'python':return 'python';
    case 'html':case 'htm':return 'html';
    default:return null;
  }
}
export function regexTestCode(pattern:string,flags:string,input:string):string{
  return `const re=new RegExp(${JSON.stringify(pattern)},${JSON.stringify(flags)});const text=${JSON.stringify(input)};const matches=[];let match;while((match=re.exec(text))!==null&&matches.length<100){matches.push({index:match.index,text:match[0]});if(!re.global&&!re.sticky)break;if(match[0]===''){const n=text.codePointAt(re.lastIndex);re.lastIndex+=(re.unicode||re.unicodeSets)&&n>65535?2:1;}}return matches;`;
}
