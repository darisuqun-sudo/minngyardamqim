/* Only the shared browser appearance preference is read or written. */
(function(){
 'use strict';
 if(/^\/yusuf\/?$/.test(location.pathname))return;
 const KEY='app_theme_mode',modes=['system','light','dark','midnight','oled','sepia'];
 const normalize=value=>modes.includes(value)?value:'system';
 function read(){try {let value=localStorage.getItem(KEY);try{value=JSON.parse(value)}catch{}return normalize(value)}catch{return 'system'}}
 const root=document.documentElement;
 const media=typeof matchMedia==='function'?matchMedia('(prefers-color-scheme: dark)'):null;
 function updateBar(){const meta=document.querySelector('meta[name="theme-color"]');if(meta){const page=getComputedStyle(root).getPropertyValue('--page').trim();if(page)meta.content=page}}
 function apply(value){const mode=normalize(value);root.dataset.theme=mode;for(const select of document.querySelectorAll('[data-appearance-select]'))select.value=mode;updateBar()}
 apply(read());
 function ready(){
  apply(read());
  for(const select of document.querySelectorAll('[data-appearance-select]')) select.addEventListener('change',()=>{
   const mode=normalize(select.value);apply(mode);
   try{if(window.IntilAccountVault)window.IntilAccountVault.storage.setItem(KEY,mode);else localStorage.setItem(KEY,mode)}catch{}
  });
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
 window.addEventListener('storage',event=>{if(event.key===KEY||event.key===null)apply(read())});
 media?.addEventListener?.('change',()=>{if(root.dataset.theme==='system')updateBar()});
})();
