import { vault } from '../accountVault';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CircleUserRound, Eye, EyeOff, LogOut, X, Download, Upload, Copy } from 'lucide-react';
import { visitorAccountText } from '../data/visitorAccountCopy';
import type { AppLanguage } from '../types';
import { normalizeVisitorEmail, validateVisitorCredentials, validateVisitorEmailCredentials, type VisitorSession } from '../visitorAccount';

const accountErrors = {
  email_not_username:'Use your old username here, not an email address.',
  invalid_input:'Use a valid username and password.',
  invalid_username:'Enter a username, or shorten it if it is too long.',
  invalid_email:'Enter a valid email address.',
  missing_password:'Enter your password.',
  password_too_short:'Use at least 15 characters.',
  password_too_long:'Your password is too long. Shorten it and try again.',
  invalid_credentials:'The username or password is incorrect.',
  invalid_code:'The verification code is invalid or expired.',
  email_unconfirmed:'Confirm your email before signing in.',
  email_unavailable:'Email delivery is unavailable. Try again later.',
  weak_password:'Choose a stronger password.',
  same_password:'Choose a different password and request a new recovery code.',
  reset_weak_password:'Choose a stronger password and request a new recovery code.',
  reset_retry:'The password update could not be completed. Request a new recovery code.',
  rate_limited:'Too many attempts. Try again later.',
  unavailable:'The account service is temporarily unavailable.',
  logout_unconfirmed:'Sign-out could not be confirmed. Reconnect and try again.',
};
type Mode='login'|'register'|'confirm'|'recover'|'reset';
type Action=Mode|'resend'|'logout';
type Payload={email?:string;username?:string;password?:string;code?:string};
const logoutFailureMessage: Record<AppLanguage,string>={
  en:accountErrors.logout_unconfirmed,
  ug:'ھېساباتتىن چىقىشنى جەزملەشتۈرگىلى بولمىدى. تورغا قايتا ئۇلاپ، يەنە سىناڭ.',
  tr:'Çıkış doğrulanamadı. İnternete yeniden bağlanıp tekrar deneyin.',
  ar:'تعذّر تأكيد تسجيل الخروج. أعد الاتصال بالإنترنت وحاول مرة أخرى.',
};

export function VisitorAccountControl({lang,sidebar=false}:{lang:AppLanguage;sidebar?:boolean}){
  const label=(key:string)=>visitorAccountText(lang,key);
  const dialog=useRef<HTMLDialogElement>(null),usernameField=useRef<HTMLInputElement>(null),passwordField=useRef<HTMLInputElement>(null),codeField=useRef<HTMLInputElement>(null);
  const [session,setSession]=useState<VisitorSession|null>(null);
  const [checking,setChecking]=useState(true),[checkAttempt,setCheckAttempt]=useState(0);
  const [mode,setMode]=useState<Mode>('login'),[legacyLogin,setLegacyLogin]=useState(false);
  const [username,setUsername]=useState(''),[password,setPassword]=useState(''),[code,setCode]=useState(''),[showPassword,setShowPassword]=useState(false);
  const [error,setError]=useState<keyof typeof accountErrors|null>(null),[notice,setNotice]=useState('');
  const [pending,setPending]=useState(false),[backupPending,setBackupPending]=useState(false),[backupError,setBackupError]=useState(false);
  const account=session?.account;
  const [transferError,setTransferError]=useState(false);
  const transferAvailable=Boolean(account&&vault().canTransfer?.());
  const copyAvailable=transferAvailable&&vault().legacyCount()>0;
  async function transfer(kind:'copy'|'restore',raw?:string){
    setTransferError(false);
    if(!vault().canTransfer?.()){setTransferError(true);return;}
    const message=kind==='copy'?'Confirm these old local records belong to you. The originals will not be deleted.':'Restore this same-account encrypted backup into empty storage?';
    if(!window.confirm(label(message)))return;
    setBackupPending(true);dialog.current?.close();
    try{
      const outcome=await vault().transferIntoEmpty(kind,raw);
      if(outcome==='rejected'){setTransferError(true);dialog.current?.showModal();}
    }catch{setTransferError(true);dialog.current?.showModal();}
    finally{setBackupPending(false)}
  }
  function pickEncryptedBackup(){
    if(!vault().canTransfer?.()||!dialog.current){setTransferError(true);return;}
    // Only attach the local chooser for an explicit action, never at sign-in.
    dialog.current.querySelector('#visitor-encrypted-import')?.remove();
    const input=document.createElement('input');input.id='visitor-encrypted-import';input.type='file';input.accept='.json,application/json';input.hidden=true;
    input.addEventListener('cancel',()=>input.remove(),{once:true});
    input.addEventListener('change',async()=>{
      const file=input.files?.[0];input.remove();
      if(!file)return;
      try{if(file.size>20*1024*1024)throw Error('Backup too large');await transfer('restore',await file.text())}
      catch{setTransferError(true)}
    },{once:true});
    dialog.current.append(input);input.click();
  }
  const needsPassword=mode==='login'||mode==='register'||mode==='reset';
  const needsCode=mode==='confirm'||mode==='reset';
  const usernameInvalid=error==='invalid_username'||error==='invalid_email'||error==='email_not_username';
  const passwordInvalid=error==='missing_password'||error==='password_too_short'||error==='password_too_long'||error==='weak_password';
  const buttonLabel=label(account?'Your account':sidebar?'Sign in or register':'Sign in');
  const title=label(account?'Your account':mode==='register'?'Visitor registration':mode==='confirm'?'Confirm email':mode==='recover'?'Recover password':mode==='reset'?'Reset password':'Visitor sign-in');
  const primary=label(mode==='register'?'Create an account':mode==='confirm'?'Confirm email':mode==='recover'?'Send recovery code':mode==='reset'?'Reset password':'Sign in');

  useEffect(()=>{
    const controller=new AbortController();
    const timer=window.setTimeout(()=>controller.abort(),8000);
    let active=true;
    void fetch('/api/account/session',{cache:'no-store',signal:controller.signal})
      .then(async r=>r.ok?await r.json():null)
      .then(data=>{if(active)setSession(data)})
      .catch(()=>{if(active)setSession(null)})
      .finally(()=>{window.clearTimeout(timer);if(active)setChecking(false)});
    return ()=>{active=false;window.clearTimeout(timer);controller.abort()};
  },[checkAttempt]);
  function checkSession(){setChecking(true);setCheckAttempt(n=>n+1)}
  function open(){if(!pending)checkSession();dialog.current?.showModal()}
  function changeMode(next:Mode,keepNotice=false){
    setMode(next);setError(null);if(!keepNotice)setNotice('');setPassword('');setCode('');setShowPassword(false);setLegacyLogin(false);
  }
  async function submit(action:Action,payload?:Payload){
    setPending(true);setError(null);setNotice('');
    try{
      if((action==='login'||action==='logout')&&!await vault().flush()){setError('unavailable');return}
      const response=await fetch(`/api/account/${action}`,{method:'POST',cache:'no-store',
        ...(action==='logout'?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})});
      if(action==='logout'&&response.status!==204){setError('logout_unconfirmed');return}
      const data=response.status===204?null:await response.json();
      if(!response.ok){
        const key=data?.code;
        if(key==='email_unconfirmed'&&action==='login'&&!legacyLogin){changeMode('confirm');setError('email_unconfirmed');return}
        if(action==='reset'&&(key==='same_password'||key==='reset_weak_password'||key==='reset_retry')){changeMode('recover');setError(key);return}
        setError(typeof key==='string'&&Object.prototype.hasOwnProperty.call(accountErrors,key)?key as keyof typeof accountErrors:'unavailable');return
      }
      if(action==='register'||action==='resend'){
        if(!data?.confirmationRequired){setError('email_unavailable');return}
        changeMode('confirm');setNotice('Check your email for the verification code.');return
      }
      if(action==='recover'){
        if(!data?.recoveryRequired){setError('email_unavailable');return}
        changeMode('reset');setNotice('Check your email for the recovery code.');return
      }
      if(action==='confirm'||action==='reset'){
        if(action==='confirm'?!data?.confirmed:!data?.reset){setError('unavailable');return}
        changeMode('login');setNotice(action==='confirm'?'Email confirmed. Sign in with your password.':'Password updated. Sign in with your new password.');return
      }
      if(action==='login'&&!data?.account){setError('unavailable');return}
      setSession(data??{configured:true,account:null});changeMode('login');setUsername('');
      if(action!=='logout')dialog.current?.close();
      await vault().sessionChanged();
    }catch{setError(action==='logout'?'logout_unconfirmed':'unavailable')}
    finally{setPending(false)}
  }
  function onSubmit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(pending)return;
    if(legacyLogin){
      if(username.includes('@')){setError('email_not_username');usernameField.current?.focus();return}
      const c=validateVisitorCredentials(username,password,false);
      if('code' in c){setError(c.code);(c.code==='invalid_username'?usernameField:passwordField).current?.focus();return}
      void submit('login',c);return
    }
    const email=normalizeVisitorEmail(username);
    if(!email){setError('invalid_email');usernameField.current?.focus();return}
    if(needsCode&&!/^[0-9]{6,10}$/.test(code)){setError('invalid_code');codeField.current?.focus();return}
    if(needsPassword){
      const checked=validateVisitorEmailCredentials(email,password,mode!=='login');
      if('code' in checked){setError(checked.code);passwordField.current?.focus();return}
    }
    void submit(mode,{email,...(needsPassword?{password}:{}),...(needsCode?{code}:{})})
  }
  function resend(){
    const email=normalizeVisitorEmail(username);
    if(!email){setError('invalid_email');return}
    void submit(mode==='reset'?'recover':'resend',{email});
  }
  const errorText=error?label(error==='invalid_credentials'&&!legacyLogin?'The email or password is incorrect.':accountErrors[error]):'';
  return <>
    <button id="visitor-account-button" type="button" onClick={open} aria-label={buttonLabel} title={buttonLabel} aria-haspopup="dialog" aria-controls="visitor-account-dialog"
      className={sidebar?'sidebar-account-button':'workspace-header-action gap-1.5 px-2.5 text-sm font-semibold'}>
      <CircleUserRound className="size-4 shrink-0" aria-hidden="true"/>
      <span className={sidebar?'visitor-account-label':'visitor-account-label hidden whitespace-nowrap min-[420px]:inline'}>{buttonLabel}</span>
    </button>
    <dialog ref={dialog} id="visitor-account-dialog" aria-labelledby="visitor-account-title" onClose={()=>{setUsername('');changeMode('login')}}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border bg-[var(--workspace-surface)] p-5 text-[var(--workspace-ink)] shadow-2xl backdrop:bg-slate-950/65 sm:p-7" style={{borderColor:'var(--workspace-border)'}}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 id="visitor-account-title" className="text-xl font-bold">{title}</h2>
        <button type="button" aria-label={label('Close')} onClick={()=>dialog.current?.close()} className="workspace-header-action px-2"><X className="size-4" aria-hidden="true"/></button>
      </div>
      {checking?<p role="status">{label('Loading…')}</p>:!session?.configured?<div className="space-y-4">
        <p role="alert">{label(accountErrors.unavailable)}</p><button type="button" onClick={checkSession} className="workspace-header-action px-3">{label('Retry')}</button>
      </div>:account?<div className="space-y-4">
        <p className="font-semibold break-words"><bdi>{account.email??('@'+account.username)}</bdi></p>
        <p className="text-xs text-[var(--workspace-muted)]">{lang==='ug'?'خاتىرىلەر بۇ تور كۆرگۈچتە شىفىرلىق ساقلىنىدۇ؛ ئاپتوماتىك بۇلۇت ماسقەدەملەش يوق.':'Records are encrypted in this browser; automatic cloud sync is off.'}</p>
        {error&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{error==='logout_unconfirmed'?logoutFailureMessage[lang]:errorText}</p>}
        <button type="button" disabled={pending||backupPending||vault().mode()!=='account'} onClick={async()=>{setBackupError(false);setBackupPending(true);try{await vault().downloadEncrypted()}catch{setBackupError(true)}finally{setBackupPending(false)}}} className="workspace-header-action gap-2 px-3">
          <Download size={16} aria-hidden="true"/>{lang==='ug'?'شىفىرلانغان زاپاسنى چۈشۈرۈش':'Download encrypted backup'}
        </button>
        <p className="text-xs text-[var(--workspace-muted)]">{label('Restore this archive only under the same account in a browser with empty account storage. Third-party credentials are excluded.')}</p>
        {transferAvailable&&<div className="flex flex-col gap-2">
          {copyAvailable&&<button id="visitor-copy-local-records" type="button" disabled={pending||backupPending} onClick={()=>void transfer('copy')} className="workspace-header-action gap-2 px-3 text-start"><Copy size={16} aria-hidden="true"/>{label('Copy my local records')}</button>}
          <button id="visitor-restore-encrypted-backup" type="button" disabled={pending||backupPending} onClick={pickEncryptedBackup} className="workspace-header-action gap-2 px-3 text-start"><Upload size={16} aria-hidden="true"/>{label('Restore encrypted backup')}</button>
        </div>}
        {transferError&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{label('Transfer rejected. Check the account and backup file; existing records were not replaced.')}</p>}
        {backupError&&<p role="alert" className="text-red-700 text-sm">{lang==='ug'?'شىفىرلىق زاپاس ھاسىللاش مەغلۇپ بولدى. ساقلاش ھالىتىنى تەكشۈرۈڭ.':'Encrypted backup failed. Check storage and retry.'}</p>}
        <button type="button" disabled={pending||backupPending} onClick={()=>void submit('logout')} className="workspace-header-action gap-2 px-3"><LogOut size={16} aria-hidden="true"/>{label('Sign out')}</button>
      </div>:<form onSubmit={onSubmit} noValidate className="space-y-4" aria-busy={pending}>
        {notice&&<p role="status" className="text-sm font-semibold text-[var(--workspace-accent)]">{label(notice)}</p>}
        <div className="space-y-1.5">
          <label htmlFor="visitor-username" className="block text-sm font-semibold">{label(legacyLogin?'Username':'Email address')}</label>
          <input ref={usernameField} id="visitor-username" type={legacyLogin?'text':'email'} value={username} onChange={event=>setUsername(event.target.value)}
            autoComplete="username" inputMode={legacyLogin?'text':'email'} dir="auto" spellCheck={false} autoCapitalize="none" required disabled={pending}
            aria-invalid={usernameInvalid||undefined} aria-describedby={usernameInvalid?'visitor-form-error':undefined}
            className="w-full rounded-xl border border-[var(--workspace-border)] bg-[var(--workspace-soft)] px-3 py-2"/>
        </div>
        {needsCode&&<div className="space-y-1.5">
          <label htmlFor="visitor-code" className="block text-sm font-semibold">{label('Verification code')}</label>
          <input ref={codeField} id="visitor-code" value={code} onChange={event=>setCode(event.target.value)} autoComplete="one-time-code" inputMode="numeric" dir="ltr" maxLength={10} required disabled={pending}
            aria-invalid={error==='invalid_code'||undefined} className="w-full rounded-xl border border-[var(--workspace-border)] bg-[var(--workspace-soft)] px-3 py-2"/>
        </div>}
        {needsPassword&&<div className="space-y-1.5">
          <label htmlFor="visitor-password" className="block text-sm font-semibold">{label(mode==='reset'?'New password':'Password')}</label>
          <div className="flex items-stretch gap-1.5">
            <input ref={passwordField} id="visitor-password" value={password} onChange={event=>setPassword(event.target.value)} type={showPassword?'text':'password'} autoComplete={mode==='login'?'current-password':'new-password'} dir="ltr" required disabled={pending}
              aria-invalid={passwordInvalid||undefined} aria-describedby={passwordInvalid?'visitor-form-error':undefined}
              className="min-w-0 flex-1 rounded-xl border border-[var(--workspace-border)] bg-[var(--workspace-soft)] px-3 py-2"/>
            <button type="button" onClick={()=>setShowPassword(show=>!show)} aria-label={label(showPassword?'Hide password':'Show password')} className="workspace-header-action shrink-0 px-2.5">{showPassword?<EyeOff size={16} aria-hidden="true"/>:<Eye size={16} aria-hidden="true"/>}</button>
          </div>
          {needsPassword&&mode!=='login'&&<p className="text-sm text-[var(--workspace-muted)]">{label('Use at least 15 characters.')}</p>}
        </div>}
        {error&&<p id="visitor-form-error" role="alert" className="text-sm text-red-700 dark:text-red-300">{errorText}</p>}
        <button type="submit" disabled={pending} className="min-h-10 w-full rounded-xl bg-[#2858bc] px-4 py-2 font-semibold text-white hover:bg-[#214ca6] disabled:opacity-65">{pending?label('Loading…'):primary}</button>
        {needsCode&&<button type="button" disabled={pending} onClick={resend} className="block w-full text-center text-sm font-semibold text-[var(--workspace-accent)] hover:underline">{label('Resend code')}</button>}
        {mode==='login'&&!legacyLogin&&<button type="button" disabled={pending} onClick={()=>changeMode('recover')} className="block w-full text-center text-xs font-semibold text-[var(--workspace-accent)] hover:underline">{label('Forgot password?')}</button>}
        <button type="button" disabled={pending} onClick={()=>changeMode(mode==='login'?'register':'login')} className="block w-full text-center text-sm font-semibold text-[var(--workspace-accent)] underline-offset-4 hover:underline">
          {label(mode==='login'?'Create an account':'Already have an account? Sign in')}
        </button>
        {mode==='login'&&<button type="button" disabled={pending} onClick={()=>{setLegacyLogin(!legacyLogin);setUsername('');setPassword('');setError(null);setNotice('')}} className="block w-full text-center text-xs text-[var(--workspace-muted)] hover:underline">{label(legacyLogin?'Sign in with email':'Previous username account')}</button>}
      </form>}
    </dialog>
  </>
}
