/* INTIL account-local encrypted storage. No account data or encryption keys are
   sent to the server by this module; authentication only supplies the key. */
(function (w) {
  'use strict';
  if (w.IntilAccountVault) return;
  const shared = new Set(['app_lang','app_theme_mode']);
  const privateKeys = new Set([
    'app_chat_sessions','app_chat_messages','app_active_session_id','gemini_selected_model',
    'app_roadmap_phases','app_tasks','app_notes','app_calendar_events','app_knowledge_docs',
    'app_project_blueprints','app_habits','app_transactions','app_budget_goals','app_flashcard_decks',
    'app_mind_maps','app_prompt_templates','app_standup_history','app_voice_memos','app_okr_goals',
    'app_web_articles','app_morning_briefing','app_mindfulness_journal','app_sync_snapshots',
    'app_webdav_url','app_webdav_user','ai_smart_image_history','gemini_saved_images',
    'gemini_user_projects','gemini_selected_project','assistant_auto_tts','ming_github_token',
    'ming_github_user','ming_github_last_repo','ai-ustaz-pilot-v1','ustaz-project-notebook-v1'
  ]);
  const notTransferable = new Set(['ming_github_token','ming_github_user','ming_github_last_repo','app_webdav_url','app_webdav_user','app_sync_snapshots']);
  const plainKeys = new Set(['app_active_session_id','gemini_selected_model','gemini_selected_project','assistant_auto_tts']);
  const marker='intil-vault-session-v1', signalKey='intil-vault-switch-v1';
  const enc=new TextEncoder(), dec=new TextDecoder('utf-8',{fatal:true});
  const maxRecord=8*1024*1024;
  const data=new Map(), disk=new Map(), changed=new Set();
  // Guests have no encryption key. Keep GitHub authorization in tab memory only.
  const guestCredential='ming_github_token';
  let guestToken=null;
  const purgeGuestToken=()=>{try{ls().removeItem(guestCredential)}catch{}};
  let mode='loading', scope='', cryptoKey, account=null, queue=Promise.resolve(), queued=0, failed=false, switching=false, scheduled=false, verifying=false, restoring=false, restoreFrozen=false;
  let statusWarning=null;
  const ls=()=>w.localStorage;
  const keyFor=key=>'intil-vault-v1:'+scope+':'+key;
  const aad=key=>enc.encode('intil-vault-v1:'+scope+':'+key);
  const bytesToHex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  const fromHex=hex=>Uint8Array.from(hex.match(/../g),x=>parseInt(x,16));
  const base64=bytes=>{let out='';for(let i=0;i<bytes.length;i+=8192)out+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));return w.btoa(out)};
  const unbase64=raw=>Uint8Array.from(w.atob(raw),x=>x.charCodeAt(0));
  const cleanup=()=>{cryptoKey=undefined;account=null;guestToken=null;data.clear();disk.clear();changed.clear()};
  const warn=(text)=>{
    failed=true;
    if(w.document && w.document.body){
      if(!statusWarning){statusWarning=w.document.createElement('div');statusWarning.setAttribute('role','alert');statusWarning.style.cssText='position:fixed;bottom:0;inset-inline:0;z-index:99999;background:#fff1cf;color:#733c00;padding:12px;font:14px sans-serif;text-align:center;border-top:2px solid #e9a23b';w.document.body.append(statusWarning)}
      statusWarning.textContent=text||'شىفىرلانغان ساقلاش مەغلۇپ بولدى. بەتنى ياپماي زاپاسلاڭ. / Encrypted save failed. Export a backup before leaving.';
    }
  };
  const clearWarning=()=>{if(statusWarning){statusWarning.remove();statusWarning=null}failed=false};
  const known=key=>typeof key==='string'&&(privateKeys.has(key)||shared.has(key));
  function guestGet(key){return key===guestCredential?guestToken:ls().getItem(key)}
  function guestSet(key,value){if(key===guestCredential){guestToken=value;purgeGuestToken();return}ls().setItem(key,value)}
  function guestRemove(key){if(key===guestCredential){guestToken=null;purgeGuestToken();return}ls().removeItem(key)}
  async function decrypt(key,raw){
    if(raw.length>Math.ceil(maxRecord*4/3)+300)throw Error('Large encrypted record');
    const packet=JSON.parse(raw);
    if(!packet||packet.v!==1||typeof packet.iv!=='string'||!(/^[a-f0-9]{24}$/).test(packet.iv)||typeof packet.ct!=='string'||!(/^[A-Za-z0-9+/]+={0,2}$/).test(packet.ct))throw Error('Invalid encrypted record');
    return dec.decode(await w.crypto.subtle.decrypt({name:'AES-GCM',iv:fromHex(packet.iv),additionalData:aad(key)},cryptoKey,unbase64(packet.ct)));
  }
  async function write(key){
    const value=data.has(key)?data.get(key):null, previous=disk.get(key)??null, path=keyFor(key);
    if(ls().getItem(path)!==previous)throw Error('Concurrent gallery or workspace change');
    if(value===null){ls().removeItem(path);disk.set(key,null)}
    else{
      const raw=enc.encode(value);if(raw.length>maxRecord)throw Error('Record too large');
      const iv=w.crypto.getRandomValues(new Uint8Array(12));
      const ct=new Uint8Array(await w.crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(key)},cryptoKey,raw));
      const packet=JSON.stringify({v:1,iv:bytesToHex(iv),ct:base64(ct)});
      if(ls().getItem(path)!==previous)throw Error('Concurrent workspace change');
      ls().setItem(path,packet);disk.set(key,packet);
    }
    if((data.has(key)?data.get(key):null)===value)changed.delete(key);
  }
  function schedule(){
    if(scheduled||!changed.size)return;
    scheduled=true;queued++;
    queue=queue.then(async()=>{
      try{
        for(const key of [...changed])await write(key);
        clearWarning();
      }catch{warn()}
      finally{scheduled=false;queued--;if(changed.size&&!failed)schedule()}
    });
  }
  const storage={
    getItem(key){
      if(!known(key))throw Error('Unknown workspace key');
      if(shared.has(key))return guestGet(key);
      if(mode==='account')return data.get(key)??null;
      if(mode==='guest')return guestGet(key);
      throw Error('Account storage locked');
    },
    setItem(key,value){
      if(!known(key)||typeof value!=='string')throw Error('Invalid workspace value');
      if(restoring)throw Error('Backup restore in progress');
      if(shared.has(key)){guestSet(key,value);return}
      if(switching)throw Error('Account changing');
      if(mode==='guest'){guestSet(key,value);return}
      if(mode!=='account')throw Error('Account storage locked');
      if(enc.encode(value).length>maxRecord){warn();throw Error('Record too large')}
      if(data.get(key)===value)return;
      data.set(key,value);changed.add(key);schedule();
    },
    removeItem(key){
      if(!known(key))throw Error('Unknown workspace key');
      if(restoring)throw Error('Backup restore in progress');
      if(shared.has(key)){guestRemove(key);return}
      if(switching)throw Error('Account changing');
      if(mode==='guest'){guestRemove(key);return}
      if(mode!=='account')throw Error('Account storage locked');
      if(!data.has(key))return;data.delete(key);changed.add(key);schedule();
    }
  };
  async function flush(){
    if(restoreFrozen)return false; // A refresh barrier authorizes no further writes.
    if(mode!=='account')return mode==='guest';
    if(changed.size&&!scheduled)schedule();
    let pending;do{pending=queue;await pending}while(pending!==queue);
    return !changed.size&&!failed;
  }
  function presentLock(text){
    if(!w.document||!w.document.body)return;
    const panel=w.document.createElement('div');panel.setAttribute('role','alert');panel.style.cssText='position:fixed;inset:0;z-index:100000;background:#f8fafc;color:#172538;display:grid;place-content:center;gap:16px;padding:24px;font:16px sans-serif;text-align:center';
    const msg=w.document.createElement('p');msg.textContent=text||'ھېساباتنىڭ شىفىرلانغان ساقلاش بوشلۇقىنى ئاچقىلى بولمىدى. بۇرۇنقى خاتىرىلەرگە تەگمىدۇق. / Account storage is locked; existing records are untouched.';
    const retry=w.document.createElement('button');retry.textContent='قايتا سىناش / Retry';retry.onclick=()=>w.location.reload();
    const logout=w.document.createElement('button');logout.textContent='ھېساباتتىن چىقىش / Sign out';logout.onclick=async()=>{
      if(!w.confirm('ساقلانغان خاتىرىلەرنى ئۆچۈرمەي ھېساباتتىن چىقامسىز؟ / Sign out without deleting saved records?'))return;
      try{
        const result=await w.fetch('/api/account/logout',{method:'POST',credentials:'same-origin',cache:'no-store'});
        if(result.status===204){await switchReload(true);return}
      }catch{}
      msg.textContent='ھېساباتتىن چىقىش جەزملەشتۈرۈلمىدى. قايتا سىناڭ. / Sign-out was not confirmed; retry.';
    };
    panel.append(msg,retry,logout);w.document.body.append(panel);
  }
  async function session(){
    const controller=new AbortController(), timer=w.setTimeout(()=>controller.abort(),8000);
    try{
      const r=await w.fetch('/api/account/vault',{credentials:'same-origin',cache:'no-store',signal:controller.signal,headers:{Accept:'application/json'}});
      if(!r.ok)throw Error('Unavailable');
      const reply=await r.json();
      if(!reply||typeof reply.configured!=='boolean'||!('account' in reply))throw Error('Invalid account response');
      if(reply.account===null)return null;
      if(typeof reply.account?.username!=='string'||!(/^[a-f0-9]{64}$/).test(reply.vault?.scope||'')||!(/^[a-f0-9]{64}$/).test(reply.vault?.key||''))throw Error('Invalid vault key');
      return reply;
    }finally{w.clearTimeout(timer)}
  }
  async function boot(){
    // Remove a legacy unencrypted credential without reading or transferring it.
    // No account ciphertext, user records, or external GitHub credentials change.
    purgeGuestToken();
    let reply;
    try{reply=await session()}catch{
      // Offline guests may continue. If this device last held a signed-in
      // workspace, never substitute guest content for an unverified session.
      try{if(ls().getItem(marker)==='account'){mode='locked';presentLock();return mode}}catch{}
      mode='guest';return mode;
    }
    if(!reply){mode='guest';try{guestRemove(marker)}catch{};return mode}
    try{
      if(!w.crypto?.subtle)throw Error('Encryption unavailable');
      scope=reply.vault.scope;account=reply.account;
      cryptoKey=await w.crypto.subtle.importKey('raw',fromHex(reply.vault.key),{name:'AES-GCM'},false,['encrypt','decrypt']);
      reply.vault.key='';
      // Read and authenticate every record before the app renders. Never
      // replace unreadable ciphertext with defaults.
      for(const key of privateKeys){
        const raw=ls().getItem(keyFor(key));disk.set(key,raw);
        if(raw!==null)data.set(key,await decrypt(key,raw));
      }
      ls().setItem(marker,'account');
      mode='account';return mode;
    }catch{cleanup();mode='locked';presentLock();return mode}
  }
  async function switchReload(broadcast){
    guestToken=null;
    if(restoreFrozen){
      // Do not silently leave an uncertain/committed workspace or flush
      // stale UI state. A different account may now own the cookie: clear
      // private memory immediately, keep the notice, and let the explicit
      // refresh open the correct account.
      if(broadcast){try{ls().setItem(signalKey,Date.now()+':'+Math.random())}catch{}}
      if(mode==='account'){cleanup();mode='locked';}
      return;
    }
    if(switching)return;
    switching=true;
    // Keep old account ciphertext separate even if the cookie has changed.
    const ok=await flush();
    if(broadcast){try{ls().setItem(signalKey,Date.now()+':'+Math.random())}catch{}}
    if(!ok&&mode==='account'){
      switching=false;mode='locked';
      // Another tab may have switched users. Never leave the old workspace
      // readable in the page. Existing encrypted copies are preserved.
      cleanup();
      if(w.document?.body)w.document.body.replaceChildren();
      presentLock('ھېسابات ئالماشتى؛ بەزى يېڭى ئۆزگەرتىشلەر ساقلانمىدى. بۇرۇنقى شىفىرلىق نۇسخا ساق. / Account changed; some unsaved edits could not be saved. Previous encrypted records are intact.');return;
    }
    if(w.document?.body)w.document.body.style.visibility='hidden';
    cleanup();w.location.reload();
  }
  async function verify(){
    if(switching||verifying||restoring||mode==='loading'||mode==='locked')return;
    verifying=true;
    try{
      const reply=await session();
      if((reply?.vault.scope||'')!==(mode==='account'?scope:'')){await switchReload(false)}
    }catch{if(mode==='account'){await switchReload(false)}}
    finally{verifying=false}
  }
  // A user may move their own old browser records into an empty account, but
  // never another account's existing records. Exclude third-party secrets.
  function legacyCount(){
    if(mode!=='account'||data.size)return 0;
    try{return [...privateKeys].filter(k=>!notTransferable.has(k)&&guestGet(k)!==null).length}catch{return 0}
  }
  async function copyLegacy(){
    if(restoreFrozen||mode!=='account'||data.size)throw Error('Account not empty or awaiting refresh');
    const entries=[];
    for(const key of privateKeys){
      if(notTransferable.has(key))continue;
      const value=guestGet(key);if(value===null)continue;
      if(enc.encode(value).length>maxRecord)throw Error('Legacy record too large');
      if(!plainKeys.has(key))JSON.parse(value);
      entries.push([key,value]);
    }
    if(!entries.length)return true;
    const records=[];
    for(const [key,value] of entries){
      const iv=w.crypto.getRandomValues(new Uint8Array(12));
      const ct=new Uint8Array(await w.crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(key)},cryptoKey,enc.encode(value)));
      records.push([key,JSON.stringify({v:1,iv:bytesToHex(iv),ct:base64(ct)})]);
    }
    await restoreEncrypted(JSON.stringify({format:'intil-account-vault',version:1,scope,records}));
    return true;
  }
  const backupExcluded=new Set(['ming_github_token','ming_github_user','ming_github_last_repo','app_webdav_url','app_webdav_user']);
  const backupLimit=20*1024*1024;
  async function exportEncrypted(){
    if(mode!=='account'||!await flush())throw Error('Vault not saved');
    const records=[];
    for(const key of privateKeys){
      if(backupExcluded.has(key))continue;
      const raw=disk.get(key);
      if(raw!=null){
        if(ls().getItem(keyFor(key))!==raw)throw Error('Vault changed');
        records.push([key,raw])
      }
    }
    if(!records.length)throw Error('Empty vault');
    const result=JSON.stringify({format:'intil-account-vault',version:1,scope,records});
    if(enc.encode(result).length>backupLimit)throw Error('Archive too large');
    return result;
  }
  async function restoreEncrypted(raw){
    if(restoreFrozen||mode!=='account'||data.size||typeof raw!=='string'||enc.encode(raw).length>backupLimit)throw Error('Restore requires empty account storage');
    const archive=JSON.parse(raw);
    if(!archive||archive.format!=='intil-account-vault'||archive.version!==1||archive.scope!==scope||!Array.isArray(archive.records)||!archive.records.length||archive.records.length>privateKeys.size)throw Error('Archive belongs to another account or is invalid');
    const seen=new Set(), verified=[];
    for(const pair of archive.records){
      if(!Array.isArray(pair)||pair.length!==2||!privateKeys.has(pair[0])||backupExcluded.has(pair[0])||seen.has(pair[0])||typeof pair[1]!=='string')throw Error('Invalid archive entry');
      const [key,packet]=pair;seen.add(key);
      const value=await decrypt(key,packet);verified.push({key,packet,value});
    }
    // Preflight every record and never replace current account data. Roll back
    // only our newly inserted ciphertext on quota/conflict.
    if([...privateKeys].some(key=>ls().getItem(keyFor(key))!==null))throw Error('Account vault no longer empty');
    const written=[];
    try{
      for(const item of verified){
        const path=keyFor(item.key);
        if(ls().getItem(path)!==null)throw Error('Concurrent restore');
        ls().setItem(path,item.packet);written.push(item);
      }
    }catch(error){
      for(const item of written.reverse()){
        const path=keyFor(item.key);
        if(ls().getItem(path)===item.packet)ls().removeItem(path)
      }
      throw error;
    }
    for(const item of verified){data.set(item.key,item.value);disk.set(item.key,item.packet)}
    return verified.length;
  }
  // Plain workspace backups have been parsed and validated by the UI. Keep
  // this second key boundary independent of encrypted archives and credentials.
  const replaceable=new Set(['app_tasks','app_notes','app_chat_sessions','app_calendar_events','app_knowledge_docs','app_project_blueprints','app_habits','app_transactions','app_budget_goals','app_flashcard_decks','app_mind_maps','app_prompt_templates','app_standup_history','app_voice_memos','app_okr_goals','app_web_articles','app_roadmap_phases','app_mindfulness_journal','app_morning_briefing','app_lang','app_theme_mode','gemini_selected_model','app_active_session_id']);
  // When the restore is finished, never let the still-mounted workspace
  // write its pre-restore React state back to the just-committed storage.
  // The next page boot reads and authenticates the stored records afresh.
  function presentRestoreNotice(outcome){
    if(!w.document?.body)return;
    try{
      const panel=w.document.createElement('div');panel.setAttribute('role','alertdialog');panel.setAttribute('aria-modal','true');
      panel.setAttribute('aria-labelledby','intil-restore-notice-text');
      panel.id='intil-restore-notice';
      panel.style.cssText='position:fixed;inset:0;z-index:100001;background:#f8fafc;color:#172538;display:grid;place-content:center;gap:16px;padding:24px;font:16px sans-serif;text-align:center';
      const msg=w.document.createElement('p');msg.id='intil-restore-notice-text';msg.style.maxWidth='560px';
      msg.textContent=outcome==='rollback-uncertain'
        ?'ئەسلى ھالەتكە قايتۇرۇش جەزملەشمىدى؛ بەزى خاتىرىلەر ئۆزگەرگەن بولۇشى مۇمكىن. زاپاس ھۆججەتنى ساقلاڭ. قايتا سىناشتىن بۇرۇن بەتنى يېڭىلاپ خاتىرىلەرنى تەكشۈرۈڭ. / Restore rollback could not be confirmed. Some records may have changed. Keep the backup file and refresh to inspect saved records before retrying.'
        :'تاللانغان ئۆزگەرتىشلەر يەرلىك ساقلىغۇچقا مۇۋەپپەقىيەتلىك يېزىلدى. بەت يېڭىلانمىسا، يېڭىلاش كۇنۇپكىسىنى بېسىڭ. / Selected changes were saved locally. Refresh if the workspace has not updated.';
      const refresh=w.document.createElement('button');refresh.textContent='بەتنى يېڭىلاش / Refresh workspace';
      refresh.onclick=()=>{try{w.location.reload()}catch{}};
      for(const child of w.document.body.children)child.inert=true;
      panel.append(msg,refresh);w.document.body.append(panel);refresh.focus();
    }catch{/* Keep the storage lock even if this browser cannot display the notice. */}
  }
  async function replaceBackupEntries(entries,refreshAfterCommit=false){
    if(!Array.isArray(entries)||!entries.length||entries.length>replaceable.size||restoring||switching||!['guest','account'].includes(mode))throw Error('Invalid backup restore');
    const seen=new Set();
    for(const pair of entries){
      if(!Array.isArray(pair)||pair.length!==2||!replaceable.has(pair[0])||seen.has(pair[0])||typeof pair[1]!=='string'||enc.encode(pair[1]).length>maxRecord)throw Error('Invalid backup section');
      seen.add(pair[0]);
      if(!plainKeys.has(pair[0])&&!shared.has(pair[0]))JSON.parse(pair[1]);
    }
    restoring=true;
    const initialMode=mode, initialScope=scope, initialKey=cryptoKey;
    let keepLocked=false;
    try{
      if(!await flush())throw Error('Existing records could not be saved');
      // Prepare every record before writing. No partial in-memory updates.
      const prepared=[];
      for(const [key,value] of entries){
        const encrypted=initialMode==='account'&&!shared.has(key);
        const path=encrypted?keyFor(key):key;
        const previous=encrypted?(disk.get(key)??null):ls().getItem(path);
        let packet=value;
        if(encrypted){
          const iv=w.crypto.getRandomValues(new Uint8Array(12));
          const ct=new Uint8Array(await w.crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(key)},initialKey,enc.encode(value)));
          packet=JSON.stringify({v:1,iv:bytesToHex(iv),ct:base64(ct)});
        }
        prepared.push({key,value,encrypted,path,previous,packet});
      }
      if(mode!==initialMode||scope!==initialScope||cryptoKey!==initialKey||switching)throw Error('Account changed during restore');
      if(prepared.some(item=>ls().getItem(item.path)!==item.previous))throw Error('Concurrent backup restore');
      const written=[];
      try{
        for(const item of prepared){
          if(ls().getItem(item.path)!==item.previous)throw Error('Concurrent backup restore');
          ls().setItem(item.path,item.packet);written.push(item);
        }
      }catch(error){
        let rollbackFailed=false;
        for(const item of written.reverse())try{
          if(ls().getItem(item.path)!==item.packet){rollbackFailed=true;continue;}
          if(item.previous===null)ls().removeItem(item.path);else ls().setItem(item.path,item.previous);
        }catch{rollbackFailed=true;}
        if(rollbackFailed){
          // An uncertain rollback is NOT an ordinary rejection. The disk
          // may differ from data/disk maps and the UI's in-memory state.
          // Freeze writes rather than retrying or silently clobbering records.
          keepLocked=true;restoreFrozen=true;
          try{warn('Restore rollback could not be confirmed.')}catch{}
          presentRestoreNotice('rollback-uncertain');
          if(refreshAfterCommit)return 'rollback-uncertain';
          throw Error('Restore rollback could not be confirmed');
        }
        throw error;
      }
      for(const item of prepared)if(item.encrypted){data.set(item.key,item.value);disk.set(item.key,item.packet);}
      if(refreshAfterCommit){
        // Pre-restore flush finished while writes were locked, and all
        // selected records are already committed. A second unrelated flush
        // cannot improve this result. Keep the lock until a real refresh;
        // failure to navigate must never be described as a failed restore.
        keepLocked=true;restoreFrozen=true;
        presentRestoreNotice('saved-refresh-required');
        try{w.location.reload()}catch{}
        return 'saved-refresh-required';
      }
      return true;
    }finally{if(!keepLocked)restoring=false;}
  }
  async function restoreBackupEntries(entries){
    try{return await replaceBackupEntries(entries,true)}catch{return 'rejected'}
  }
  async function downloadEncrypted(){
    const archive=await exportEncrypted();
    const blob=new Blob([archive],{type:'application/json'}), url=w.URL.createObjectURL(blob);
    const link=w.document.createElement('a');link.href=url;link.download='intil-encrypted-backup-'+new Date().toISOString().slice(0,10)+'.json';w.document.body.append(link);link.click();link.remove();
    w.setTimeout(()=>w.URL.revokeObjectURL(url),1000);
  }
  function offerLegacy(modeValue){
    if(modeValue!=='account'||data.size||!w.document?.body)return Promise.resolve(modeValue);
    return new Promise(resolve=>{
      const panel=w.document.createElement('div');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
      panel.style.cssText='position:fixed;inset:0;z-index:99998;background:#f8fafc;color:#172538;display:grid;place-content:center;gap:14px;padding:20px;font:16px sans-serif;text-align:center';
      const title=w.document.createElement('h2');title.textContent='شىفىرلانغان شەخسىي بوشلۇق / Encrypted account workspace';
      const msg=w.document.createElement('p');msg.style.maxWidth='560px';msg.textContent=legacyCount()?'بۇ خاتىرىلەر ھېساباتقا تەۋە قىلىنمىغان. پەقەت ئۆزىڭىزنىڭ خاتىرىلىرى بولسا كۆچۈرۈڭ. ئەسلى نۇسخا ئۆچۈرۈلمەيدۇ. / Copy only records you own. The original local copy will not be deleted.':'بۇ تور كۆرگۈچتە ھېسابات بوشلۇقىڭىز قۇرۇق. زاپاسنى ئەسلىگە كەلتۈرۈڭ ياكى يېڭىدىن باشلاڭ. / This browser has no saved account data. Restore an encrypted backup or start fresh.';
      const copy=w.document.createElement('button');copy.textContent='ئۆز خاتىرىلىرىمنى شىفىرلاپ كۆچۈرۈش / Copy my records';copy.hidden=!legacyCount();
      const fresh=w.document.createElement('button');fresh.textContent='ئايرىم يېڭى ھېسابات / Keep separate';
      const done=()=>{panel.remove();resolve(modeValue)};
      fresh.onclick=done;copy.onclick=async()=>{
        if(!w.confirm('بۇ كونا خاتىرىلەر ئۆزىڭىزنىڭمۇ؟ / Confirm these old local records belong to you.'))return;
        copy.disabled=true;fresh.disabled=true;restore.disabled=true;
        try{if(await copyLegacy()){done();return}}catch{}
        msg.textContent='كۆچۈرۈش مۇۋەپپەقىيەتلىك بولمىدى. ئەسلى خاتىرىلەر ئۆزگەرمىدى. / Copy did not complete; original records are untouched.';
        fresh.disabled=false;restore.disabled=false;copy.disabled=false;
      };
      const restore=w.document.createElement('button');restore.textContent='شىفىرلىق زاپاسنى ئەسلىگە كەلتۈرۈش / Restore encrypted backup';
      const file=w.document.createElement('input');file.type='file';file.accept='.json,application/json';file.hidden=true;
      restore.onclick=()=>file.click();
      file.onchange=async()=>{
        const selected=file.files?.[0];if(!selected)return;
        if(!w.confirm('پەقەت مۇشۇ ھېساباتنىڭ شىفىرلىق زاپاسىنى قوبۇل قىلىمىز. ئەسلىگە كەلتۈرەمسىز؟ / Restore this same-account encrypted backup into empty storage?')){file.value='';return}
        restore.disabled=true;copy.disabled=true;fresh.disabled=true;
        try{if(selected.size>backupLimit)throw Error('Archive too large');await restoreEncrypted(await selected.text());done();return}
        catch{msg.textContent='زاپاسنى ئەسلىگە كەلتۈرگىلى بولمىدى. ھېسابات، ھۆججەت ۋە ساقلاش بوشلۇقىنى تەكشۈرۈڭ. / Restore rejected. Check account, file and available storage.'}
        finally{restore.disabled=false;copy.disabled=false;fresh.disabled=false;file.value=''}
      };
      panel.append(title,msg,copy,restore,fresh,file);w.document.body.append(panel);fresh.focus();
    });
  }
  const api={storage,flush,exportEncrypted,restoreEncrypted,replaceBackupEntries,restoreBackupEntries,downloadEncrypted,mode:()=>mode,account:()=>account,legacyCount,copyLegacy,changed:()=>changed.size>0,sessionChanged:()=>switchReload(true),reload:async()=>{const saved=await flush();if(saved)w.location.reload();return saved}};
  w.IntilAccountVault=api;
  const native=w.location?.hostname==='appassets.androidplatform.net'||w.location?.protocol==='file:'||/^\/yusuf\/?$/.test(w.location?.pathname||'');
  api.ready=native?(mode='guest',Promise.resolve(mode)):boot().then(offerLegacy);
  w.addEventListener?.('storage',event=>{if(event.key===signalKey)void switchReload(false)});
  w.addEventListener?.('pagehide',event=>{if(event.persisted&&mode==='account'&&w.document?.body)w.document.body.style.visibility='hidden'});
  w.addEventListener?.('pageshow',event=>{if(event.persisted&&mode==='account')void switchReload(false);else if(event.persisted)void verify()});
  w.addEventListener?.('focus',()=>{if(!native)void verify()});
  w.addEventListener?.('beforeunload',event=>{if(queued||changed.size){event.preventDefault();event.returnValue=''}});
  if(!native)w.setInterval(()=>{if(mode==='account')void verify()},60000);
})(window);
