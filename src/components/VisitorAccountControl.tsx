import { vault } from '../accountVault';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CircleUserRound, Eye, EyeOff, LogOut, X, Download } from 'lucide-react';
import { uiText } from '../data/interfaceCopy';
import type { AppLanguage } from '../types';
import { validateVisitorCredentials, type VisitorSession } from '../visitorAccount';

const accountErrors = {
  email_not_username: 'This is an email address. Enter your username instead.',
  invalid_input: 'Use a valid username and password.',
  invalid_username: 'Enter a username with 3–30 letters or numbers. You can also use dots, underscores and hyphens after the first character.',
  missing_password: 'Enter your password.',
  password_too_short: 'Use at least 8 characters.',
  password_too_long: 'Your password is too long. Shorten it and try again.',
  invalid_credentials: 'The username or password is incorrect.',
  username_taken: 'This username is already taken. Choose another or sign in.',
  weak_password: 'Choose a stronger password.',
  rate_limited: 'Too many attempts. Try again later.',
  unavailable: 'The account service is temporarily unavailable.',
  logout_unconfirmed: 'Sign-out could not be confirmed. Reconnect and try again.',
};

const logoutFailureMessage: Record<AppLanguage, string> = {
  en: accountErrors.logout_unconfirmed,
  ug: 'ھېساباتتىن چىقىشنى جەزملەشتۈرگىلى بولمىدى. تورغا قايتا ئۇلاپ، يەنە سىناڭ.',
  tr: 'Çıkış doğrulanamadı. İnternete yeniden bağlanıp tekrar deneyin.',
  ar: 'تعذّر تأكيد تسجيل الخروج. أعد الاتصال بالإنترنت وحاول مرة أخرى.',
};

export function VisitorAccountControl({ lang, sidebar = false }: { lang: AppLanguage; sidebar?: boolean }) {
  const label = (key: string) => uiText(lang, key);
  const dialog = useRef<HTMLDialogElement>(null);
  const usernameField = useRef<HTMLInputElement>(null);
  const passwordField = useRef<HTMLInputElement>(null);
  const [session, setSession] = useState<VisitorSession | null>(null);
  const [checking, setChecking] = useState(true);
  const [checkAttempt, setCheckAttempt] = useState(0);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<keyof typeof accountErrors | null>(null);
  const [registered, setRegistered] = useState(false);
  const [pending, setPending] = useState(false);
  const [backupError,setBackupError]=useState(false);
  const [backupPending,setBackupPending]=useState(false);
  const account = session?.account;
  const buttonLabel = label(account ? 'Your account' : sidebar ? 'Sign in or register' : 'Sign in');
  const usernameInvalid = error === 'email_not_username' || error === 'invalid_username' || error === 'username_taken';
  const passwordInvalid = error === 'missing_password' || error === 'password_too_short' || error === 'password_too_long' || error === 'weak_password';

  useEffect(() => {
    const controller = new AbortController();
    async function readSession() {
      try {
        const response = await fetch('/api/account/session', { cache: 'no-store', signal: controller.signal });
        const data: VisitorSession | null = response.ok ? await response.json() : null;
        if (!controller.signal.aborted) setSession(data);
      } catch {
        if (!controller.signal.aborted) setSession(null);
      } finally {
        if (!controller.signal.aborted) setChecking(false);
      }
    }
    void readSession();
    return () => controller.abort();
  }, [checkAttempt]);

  function checkSession() {
    setChecking(true);
    setCheckAttempt((attempt) => attempt + 1);
  }

  function open() {
    if (!pending) checkSession();
    dialog.current?.showModal();
  }

  function changeMode(next: 'login' | 'register') {
    setMode(next);
    setError(null);
    setRegistered(false);
    setPassword('');
    setShowPassword(false);
  }

  async function submit(action: typeof mode | 'logout', credentials?: { username: string; password: string }) {
    setError(null);
    setPending(true);
    try {
      if(!await vault().flush()){setError('unavailable');return;}
      const response = await fetch(`/api/account/${action}`, {
        method: 'POST', cache: 'no-store',
        ...(action === 'logout' ? {} : {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(credentials),
        }),
      });
      if (action === 'logout' && response.status !== 204) {
        setError('logout_unconfirmed');
        return;
      }
      const data = response.status === 204 ? null : await response.json();
      if (!response.ok) {
        const code: unknown = data?.code;
        setError(typeof code === 'string' && Object.prototype.hasOwnProperty.call(accountErrors, code) ? code as keyof typeof accountErrors : 'unavailable');
        return;
      }
      setSession(data ?? { configured: true, account: null });
      changeMode('login');
      if (action === 'register' && !data?.account) {
        setRegistered(true);
        return;
      }
      setUsername('');
      if (action !== 'logout') dialog.current?.close();
      await vault().sessionChanged();
    } catch {
      setError(action === 'logout' ? 'logout_unconfirmed' : 'unavailable');
    } finally {
      setPending(false);
    }
  }

  function signInOrRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (username.includes('@')) {
      setError('email_not_username');
      usernameField.current?.focus();
      return;
    }
    const credentials = validateVisitorCredentials(username, password, mode === 'register');
    if ('code' in credentials) {
      setError(credentials.code);
      (credentials.code === 'invalid_username' ? usernameField : passwordField).current?.focus();
      return;
    }
    void submit(mode, credentials);
  }

  return (
    <>
      <button id="visitor-account-button" type="button" onClick={open} aria-label={buttonLabel} title={buttonLabel}
        aria-haspopup="dialog" aria-controls="visitor-account-dialog"
        className={sidebar ? 'sidebar-account-button' : 'workspace-header-action gap-1.5 px-2.5 text-sm font-semibold'}>
        <CircleUserRound className="size-4 shrink-0" aria-hidden="true" />
        <span className={sidebar ? 'visitor-account-label' : 'visitor-account-label hidden whitespace-nowrap min-[420px]:inline'}>{buttonLabel}</span>
      </button>
      <dialog ref={dialog} id="visitor-account-dialog" aria-labelledby="visitor-account-title"
        onClose={() => { setUsername(''); changeMode('login'); }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border bg-[var(--workspace-surface)] p-5 text-[var(--workspace-ink)] shadow-2xl backdrop:bg-slate-950/65 sm:p-7"
        style={{ borderColor: 'var(--workspace-border)' }}>
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 id="visitor-account-title" className="text-xl font-bold">{label(account ? 'Your account' : mode === 'register' ? 'Visitor registration' : 'Visitor sign-in')}</h2>
          <button type="button" aria-label={label('Close')} onClick={() => dialog.current?.close()}
            className="workspace-header-action px-2"><X className="size-4" aria-hidden="true" /></button>
        </div>
        <p className="text-xs text-[var(--workspace-muted)]">{lang==='ug'?'ھېساباتقا كىرگەندە خاتىرىلەر بۇ تور كۆرگۈچتە ئايرىم شىفىرلىنىدۇ. باشقا ئۈسكۈنىگە ئۆزلۈكىدىن يۆتكەلمەيدۇ. مېھمان خاتىرىلىرى ئايرىم ۋە شىفىرلانمىغان؛ ئورتاق كومپيۇتېردا شەخسىي مەزمۇن ساقلىماڭ.':'Signed-in records are encrypted separately in this browser, not automatically synchronized across devices. Guest records are separate and unencrypted; avoid private guest content on shared computers.'}</p>
        {checking ? <p role="status">{label('Loading…')}</p> : !session?.configured ? (
          <div className="space-y-4">
            <p role="alert">{label(accountErrors.unavailable)}</p>
            <button type="button" onClick={checkSession} className="workspace-header-action px-3">{label('Retry')}</button>
          </div>
        ) : account ? (
          <div className="space-y-4">
            <p className="font-semibold"><bdi>@{account.username}</bdi></p>
            {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error === 'logout_unconfirmed' ? logoutFailureMessage[lang] : label(accountErrors[error])}</p>}
            <button type="button" disabled={pending||backupPending||vault().mode()!=='account'} onClick={async()=>{setBackupError(false);setBackupPending(true);try{await vault().downloadEncrypted()}catch{setBackupError(true)}finally{setBackupPending(false)}}} className="workspace-header-action gap-2 px-3">
              <Download size={16} aria-hidden="true" />{lang==='ug'?'شىفىرلانغان زاپاسنى چۈشۈرۈش':'Download encrypted backup'}
            </button>
            <p className="text-xs text-[var(--workspace-muted)]">{lang==='ug'?'زاپاسنى باشقا تور كۆرگۈچتە مۇشۇ ھېسابات بىلەن كىرىپ، بوشلۇق قۇرۇق بولغاندا ئەسلىگە كەلتۈرەلەيسىز. باشقا مۇلازىمەتنىڭ ئاچقۇچى قوشۇلمايدۇ.':'Restore this archive only under the same account in a browser with empty account storage. Third-party credentials are excluded.'}</p>
            {backupError&&<p role="alert" className="text-red-700 text-sm">{lang==='ug'?'شىفىرلىق زاپاس ھاسىللاش مەغلۇپ بولدى. ساقلاش ھالىتىنى تەكشۈرۈڭ.':'Encrypted backup failed. Check storage and retry.'}</p>}
            <button type="button" disabled={pending||backupPending} onClick={() => void submit('logout')} className="workspace-header-action gap-2 px-3">
              <LogOut size={16} aria-hidden="true" />{label('Sign out')}
            </button>
          </div>
        ) : (
          <form onSubmit={signInOrRegister} noValidate className="space-y-4" aria-busy={pending}>
            {registered && <p role="status" className="text-sm font-semibold text-[var(--workspace-accent)]">{label('Your account is ready. Sign in to continue.')}</p>}
            <div className="space-y-1.5">
              <label htmlFor="visitor-username" className="block text-sm font-semibold">{label('Username')}</label>
              <input ref={usernameField} id="visitor-username" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username"
                dir="auto" spellCheck={false} autoCapitalize="none" required aria-invalid={usernameInvalid || undefined}
                aria-describedby={usernameInvalid ? 'visitor-form-error' : 'visitor-username-help'}
                className="w-full rounded-xl border border-[var(--workspace-border)] bg-[var(--workspace-soft)] px-3 py-2" />
              <p id="visitor-username-help" className="text-sm text-[var(--workspace-muted)]">{label('Choose a username, not an email address. Example: ئۆگەنگۈچى or reader01.')}</p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="visitor-password" className="block text-sm font-semibold">{label('Password')}</label>
              <div className="flex items-stretch gap-1.5">
                <input ref={passwordField} id="visitor-password" value={password} onChange={(event) => setPassword(event.target.value)} type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'} dir="ltr" required aria-invalid={passwordInvalid || undefined}
                  aria-describedby={passwordInvalid ? 'visitor-form-error' : mode === 'register' ? 'visitor-password-help' : undefined}
                  className="min-w-0 flex-1 rounded-xl border border-[var(--workspace-border)] bg-[var(--workspace-soft)] px-3 py-2" />
                <button type="button" onClick={() => setShowPassword((show) => !show)} aria-label={label(showPassword ? 'Hide password' : 'Show password')}
                  className="workspace-header-action shrink-0 px-2.5">
                  {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
              </div>
              {mode === 'register' && <p id="visitor-password-help" className="text-sm text-[var(--workspace-muted)]">{label('Use at least 8 characters. Email password reset is unavailable.')}</p>}
            </div>
            {error && <p id="visitor-form-error" role="alert" className="text-sm text-red-700 dark:text-red-300">{label(accountErrors[error])}</p>}
            <button type="submit" disabled={pending} className="min-h-10 w-full rounded-xl bg-[#2858bc] px-4 py-2 font-semibold text-white hover:bg-[#214ca6] disabled:opacity-65">
              {label(pending ? 'Loading…' : mode === 'register' ? 'Create an account' : 'Sign in')}
            </button>
            <button type="button" disabled={pending} onClick={() => changeMode(mode === 'login' ? 'register' : 'login')}
              className="block w-full text-center text-sm font-semibold text-[var(--workspace-accent)] underline-offset-4 hover:underline">
              {label(mode === 'login' ? 'Create an account' : 'Already have an account? Sign in')}
            </button>
          </form>
        )}
      </dialog>
    </>
  );
}
